// js/foundation/rng.js — counter-based RNG（死碼，flag 預設關，唔入主迴圈）
// hash(seed, stream, entity, tick) 純函數：同輸入永遠同輸出，唔靠呼叫次序，
// 唔用 Math.random / Date。rngVersion 凍結解讀：改算法必須升版，舊種子唔會靜默變結果。
export const RNG_VERSION = 1;

const u32 = (n) => n >>> 0;
// FNV-1a 32-bit：字串 stream/entity 名轉整數，跨平台一致（只用 charCode 低 16 位逐字混）
export function hashString(s) {
  let h = 0x811c9dc5;
  const str = String(s);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i) & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= (str.charCodeAt(i) >> 8) & 0xff;
    h = Math.imul(h, 0x01000193);
  }
  return u32(h);
}
// murmur3 fmix32 finalizer：雪崩，令相鄰 tick/entity 輸出唔相關
function fmix32(h) {
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16; return u32(h);
}
const asKey = (v) => (typeof v === "number" ? u32(Math.trunc(v)) : hashString(v));

// 核心：counter-based，tick 就係 counter；唔同 stream/entity 天然分流，互唔干擾
export function rngU32(seed, stream, entity, tick) {
  let h = u32(Math.trunc(seed) ^ Math.imul(RNG_VERSION, 0x9e3779b9));
  h = fmix32(h ^ asKey(stream));
  h = fmix32(h ^ asKey(entity));
  h = fmix32(h ^ u32(Math.trunc(tick)));
  return h;
}
export const rngFloat = (seed, stream, entity, tick) =>
  rngU32(seed, stream, entity, tick) / 4294967296; // [0,1)
// 整數 [min, max] 含兩端；用 modulo，偏差 < range/2^32，遊戲用途可接受並寫明
export function rngInt(seed, stream, entity, tick, min, max) {
  const lo = Math.trunc(min), hi = Math.trunc(max);
  if (!(hi >= lo)) throw new RangeError("rngInt: max < min");
  return lo + (rngU32(seed, stream, entity, tick) % (hi - lo + 1));
}
export const rngChance = (seed, stream, entity, tick, p) =>
  rngFloat(seed, stream, entity, tick) < p;
