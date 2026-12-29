// js/foundation/genome.js — 統一 DNA 基因引擎（死碼，flag 預設關，唔入主迴圈）
// 動物/植物/現代科技/建築/精石共用同一位串基因組：128/256/1024 位（64 位太少，唔支援）。
// 只存基因組 hex 位串 + genomeVersion，表現型即時解碼唔存；1024 位 = 128B = 256 hex 字元。
// 表現型由位點分段解碼生成，唔查表寫死結果；所有域戰力入統一 budget 封頂，
// 代價位點強制取捨；科技/建築異變唔繞研發時間同資源成本（解碼只出傾向，成本由玩法層照收）；
// 動物/植物/精石異變唔出真 AENO（呢度冇任何貨幣欄位）。
import { rngU32, rngFloat, rngInt } from "./rng.js";

export const GENOME_VERSION = 1;
export const GENOME_SIZES = Object.freeze([128, 256, 1024]);
export const GENOME_DOMAINS = Object.freeze(["animal", "plant", "tech", "building", "ore"]);
export const BUDGET_CAP = 100; // 統一戰力封頂（含直接增傷/控制/共鳴等全部傾向，玩法層唔准另加唔入帳）

// 位點分段（比例，×基因組長度）：形態/元素/行為/生長/科技親和/代價/共鳴/隱性儲備
export const SEGMENTS = Object.freeze([
  ["morphology", 0.25], ["element", 0.125], ["behaviour", 0.1875], ["growth", 0.125],
  ["techAffinity", 0.125], ["cost", 0.0625], ["resonance", 0.0625], ["recessive", 0.0625],
]);
export function segmentRanges(bits) {
  if (!GENOME_SIZES.includes(bits)) throw new RangeError(`genome bits must be ${GENOME_SIZES}`);
  let at = 0; const out = {};
  for (const [name, frac] of SEGMENTS) { const len = Math.round(bits * frac); out[name] = [at, at + len]; at += len; }
  return out;
}

// 位串以 hex 存：每字元 4 位。createGenome 由種子確定性生成（同種子同基因組）。
export function createGenome(seed, entity, bits = 256) {
  if (!GENOME_SIZES.includes(bits)) throw new RangeError(`genome bits must be ${GENOME_SIZES}`);
  let hex = "";
  for (let i = 0; i < bits / 32; i++)
    hex += rngU32(seed, "genome-init", entity, i).toString(16).padStart(8, "0");
  return { bits, hex, genomeVersion: GENOME_VERSION };
}
export function validateGenome(g) {
  const errors = [];
  if (!g || typeof g !== "object") return ["genome not object"];
  if (!GENOME_SIZES.includes(g.bits)) errors.push(`bits ${g.bits} not in ${GENOME_SIZES}`);
  else if (typeof g.hex !== "string" || g.hex.length !== g.bits / 4 || !/^[0-9a-f]+$/.test(g.hex))
    errors.push("hex length/charset mismatch");
  if (g.genomeVersion !== GENOME_VERSION) errors.push(`genomeVersion ${g.genomeVersion} != ${GENOME_VERSION} (凍結解讀，唔靜默重解)`);
  return errors;
}
const bitAt = (hex, i) => (parseInt(hex[i >> 2], 16) >> (3 - (i & 3))) & 1;
function withBit(hex, i, v) {
  const at = i >> 2, mask = 1 << (3 - (i & 3));
  const nib = v ? parseInt(hex[at], 16) | mask : parseInt(hex[at], 16) & ~mask;
  return hex.slice(0, at) + nib.toString(16) + hex.slice(at + 1);
}
// 分段值 0..1：段內位嘅加權平均（高位權重高），連續值令表現型唔係查表幾款
export function segmentValue(g, name) {
  const [a, b] = segmentRanges(g.bits)[name];
  let sum = 0, wsum = 0;
  for (let i = a; i < b; i++) { const w = b - i; sum += bitAt(g.hex, i) * w; wsum += w; }
  return sum / wsum;
}

// 每域解碼器介面：decoder(genome, seg) -> {traits:{名:0..1}, power:未封頂戰力傾向}
// 新域/新解碼器用 registerDecoder 掛，引擎本身唔寫死任何域結果。
const decoders = new Map();
let decodersFrozen = false;
export function registerDecoder(domain, fn) {
  if (decodersFrozen) throw new Error("decoders frozen (genomeVersion freeze)");
  if (!GENOME_DOMAINS.includes(domain)) throw new RangeError(`unknown domain ${domain}`);
  if (typeof fn !== "function") throw new TypeError("decoder must be function");
  if (decoders.has(domain)) throw new Error(`decoder ${domain} already registered`);
  decoders.set(domain, fn);
}
export function freezeDecoders(){ decodersFrozen = true; }
const DOMAIN_TRAITS = { // 傾向名單只係介面標籤，數值全部由基因位點解碼
  animal: ["speed", "bite", "sense", "endurance"],
  plant: ["yield", "hardiness", "spread", "glow"],
  tech: ["efficiency", "precision", "durability", "automation"],
  building: ["defense", "capacity", "repair", "aura"],
  ore: ["affinity", "purity", "resonanceGain", "stability"],
};
const TRAIT_SEGMENTS = ["morphology", "element", "behaviour", "growth"];
for (const domain of GENOME_DOMAINS) {
  registerDecoder(domain, (g, seg) => {
    const traits = {};
    DOMAIN_TRAITS[domain].forEach((t, i) => {
      // 每性狀混兩個分段 + 隱性儲備小量：連鎖效應，唔係單段直出
      traits[t] = Math.min(1, 0.65 * seg[TRAIT_SEGMENTS[i % 4]] +
        0.25 * seg[TRAIT_SEGMENTS[(i + 1) % 4]] + 0.10 * seg.recessive);
    });
    const raw = Object.values(traits).reduce((a, b) => a + b, 0) / DOMAIN_TRAITS[domain].length;
    return { traits, power: raw * BUDGET_CAP * 1.6 }; // 未封頂可超 cap，封頂喺 decode 統一做
  });
}

freezeDecoders();
// 解碼 + budget 封頂：power = min(cap, 未封頂 × (1 - 代價折扣))，代價越高折扣越大，強制取捨。
// 回傳只係表現型傾向，唔含貨幣/成本豁免；玩法層照收研發時間同資源。
export function decodeGenome(domain, g) {
  const errs = validateGenome(g);
  if (errs.length) throw new Error(`invalid genome: ${errs.join("; ")}`);
  const fn = decoders.get(domain);
  if (!fn) throw new RangeError(`no decoder for ${domain}`);
  const seg = {};
  for (const [name] of SEGMENTS) seg[name] = segmentValue(g, name);
  const { traits, power } = fn(g, seg);
  const cost = seg.cost; // 0..1 代價傾向（耗能/脆弱/維護，玩法層解讀）
  const capped = Math.min(BUDGET_CAP, power * (1 - 0.35 * cost));
  return { domain, genomeVersion: g.genomeVersion, traits, segments: seg,
    cost, power: Math.round(capped * 100) / 100, budgetCap: BUDGET_CAP };
}

// 突變：逐位以機率 p 翻轉，隨機源 counter-based（seed, entity, generation, 位索引），可重放。
// 中性/有害突變自然存在（翻位可升可跌性狀），防趨同靠代價段 + budget，唔靠查表修正。
export function mutateGenome(g, seed, entity, generation, p = 0.01) {
  let hex = g.hex, flips = 0;
  for (let i = 0; i < g.bits; i++) {
    if (rngFloat(seed, "genome-mutate", entity, generation * 4096 + i) < p) {
      hex = withBit(hex, i, bitAt(hex, i) ^ 1); flips++;
    }
  }
  return { genome: { bits: g.bits, hex, genomeVersion: g.genomeVersion }, flips };
}
// 重組：兩親本同長度，逐分段揀來源（分段連鎖保留），揀邊個由 counter RNG 定。
export function recombineGenome(a, b, seed, entity, generation) {
  for (const g of [a,b]) { const e=validateGenome(g); if(e.length) throw new Error(`invalid parent: ${e.join(";")}`); }
  if (a.bits !== b.bits) throw new RangeError("parents must have same bits");
  let hex = a.hex;
  const ranges = segmentRanges(a.bits);
  SEGMENTS.forEach(([name], si) => {
    if (rngInt(seed, "genome-recombine", entity, generation * 64 + si, 0, 1) === 1) {
      const [s, e] = ranges[name];
      for (let i = s; i < e; i++) hex = withBit(hex, i, bitAt(b.hex, i));
    }
  });
  return { bits: a.bits, hex, genomeVersion: GENOME_VERSION };
}
// 差異存儲：大量實體只存種子基因組 + 與基準唔同嘅位索引，載入時還原（delta 往返無損）
export function genomeDelta(base, g) {
  if (base.bits !== g.bits) throw new RangeError("delta bits mismatch");
  const diff = [];
  for (let i = 0; i < g.bits; i++) if (bitAt(base.hex, i) !== bitAt(g.hex, i)) diff.push(i);
  return diff;
}
export function applyGenomeDelta(base, diff) {
  const errs = validateGenome(base); if (errs.length) throw new Error(`invalid base: ${errs.join(";")}`);
  if (!Array.isArray(diff)) throw new TypeError("delta must be array");
  const seen = new Set();
  for (const i of diff) {
    if (!Number.isInteger(i) || i < 0 || i >= base.bits) throw new RangeError(`delta index ${i} out of range`);
    if (seen.has(i)) throw new RangeError(`delta index ${i} duplicated`);
    seen.add(i);
  }
  let hex = base.hex;
  for (const i of diff) hex = withBit(hex, i, bitAt(hex, i) ^ 1);
  return { bits: base.bits, hex, genomeVersion: base.genomeVersion };
}
