// js/foundation/save-validator.js — 存檔 validator / migration dry-run（死碼，flag 預設關）
// 只讀傳入物件：唔掂 localStorage、唔寫 live 存檔、唔真遷移。
// dry-run 回傳「計劃 + 副本預覽」，原物件保證唔變（測試有證明）；真遷移要另批啟用先准寫。
// 現行 live：aeno_v3_save schemaVersion=2（js/state.js）、aeno_v3_core34（js/core34.js）。
// 方案講嘅 additive 欄位保持 schema 不變：foundation 欄係新增，舊版讀到會忽略，唔降版覆寫。
import { RNG_VERSION } from "./rng.js";
import { GENOME_VERSION, validateGenome } from "./genome.js";
import { FOUNDATION_FLAGS } from "./flags.js";

export const CURRENT_SCHEMA_VERSION = 2;
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

// 驗 aeno_v3_save 形狀：errors=唔可以遷移，warnings=可遷移但要留意（舊欄位/未知欄保留唔刪）
export function validateSave(save) {
  const errors = [], warnings = [];
  if (!isObj(save)) return { ok: false, errors: ["save not object"], warnings };
  if (save.schemaVersion !== undefined && !isNum(save.schemaVersion)) errors.push("schemaVersion not number");
  if (isNum(save.schemaVersion) && save.schemaVersion > CURRENT_SCHEMA_VERSION)
    errors.push(`schemaVersion ${save.schemaVersion} > current ${CURRENT_SCHEMA_VERSION}: 新版存檔唯讀，唔准降版遷移`);
  for (const f of ["testPts", "civ", "lastTick", "lastSettledAt", "_rev"])
    if (save[f] !== undefined && !isNum(save[f])) errors.push(`${f} not finite number`);
  if (save.unlocked !== undefined && !Array.isArray(save.unlocked)) errors.push("unlocked not array");
  if (isNum(save.aeno) && save.aeno !== 0)
    warnings.push("legacy aeno != 0：真 AENO 保持 0，舊欄只作遷移測試分，唔准喺地基批郁");
  if (save.foundation !== undefined) {
    if (!isObj(save.foundation)) errors.push("foundation not object");
    else {
      if (save.foundation.rngVersion !== undefined && save.foundation.rngVersion !== RNG_VERSION)
        warnings.push(`foundation.rngVersion ${save.foundation.rngVersion} != ${RNG_VERSION}：凍結解讀，唔靜默重解`);
      if (save.foundation.genomeVersion !== undefined && save.foundation.genomeVersion !== GENOME_VERSION)
        warnings.push(`foundation.genomeVersion ${save.foundation.genomeVersion} != ${GENOME_VERSION}`);
      if (isObj(save.foundation.genomes))
        for (const [id, g] of Object.entries(save.foundation.genomes))
          for (const e of validateGenome(g)) errors.push(`genome ${id}: ${e}`);
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

// core34 形狀寬鬆驗證（欄位多，唔逐個寫死）：只查型別地雷，唔知欄一律保留
export function validateCoreSave(core) {
  const errors = [], warnings = [];
  if (!isObj(core)) return { ok: false, errors: ["core save not object"], warnings };
  if (core.built !== undefined && !isObj(core.built)) errors.push("built not object");
  if (core.placed !== undefined && !Array.isArray(core.placed)) errors.push("placed not array");
  if (core.lv !== undefined && !isNum(core.lv)) errors.push("lv not finite number");
  return { ok: errors.length === 0, errors, warnings };
}

// migration dry-run：唔改原物件、唔寫任何儲存。計劃係 additive：
// schemaVersion 唔升、舊欄全保留、只加 foundation 欄（flag 全關）。
// 冪等：對已加 foundation 嘅副本再 dry-run，計劃唔會重複加。
export function migrationDryRun(save) {
  const v = validateSave(save);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings, plan: [], preview: null };
  const preview = JSON.parse(JSON.stringify(save)); // 深副本，原物件唔郁
  const plan = [];
  if (!isObj(preview.foundation)) {
    preview.foundation = { rngVersion: RNG_VERSION, genomeVersion: GENOME_VERSION,
      flags: { ...FOUNDATION_FLAGS }, genomes: {} };
    plan.push("add foundation{rngVersion,genomeVersion,flags(all false),genomes:{}} (additive, schemaVersion 不變)");
  } else {
    plan.push("foundation 已存在：唔重複加（冪等）");
    if (preview.foundation.rngVersion === undefined) { preview.foundation.rngVersion = RNG_VERSION; plan.push("add foundation.rngVersion"); }
    if (preview.foundation.genomeVersion === undefined) { preview.foundation.genomeVersion = GENOME_VERSION; plan.push("add foundation.genomeVersion"); }
  }
  plan.push("真遷移前先備份原 key（backup key），寫入用 transaction id 冪等；呢批 dry-run 唔執行");
  return { ok: true, errors: [], warnings: v.warnings, plan, preview };
}
