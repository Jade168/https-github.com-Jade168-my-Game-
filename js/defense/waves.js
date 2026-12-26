import { rngInt } from "../foundation/rng.js";
// 4方位顯示=4數據;確定性波次;克制增傷差唔係打唔到(飛行初期彈網可打)
export const COUNTER = Object.freeze({ // 武器->獸種倍率
  bow:{flyer:1.15,ground:1,siege:0.9,healer:1},
  net:{flyer:1.15,ground:0.9,siege:0.9,healer:1},
  cannon:{flyer:0.9,ground:1.15,siege:1.15,healer:1},
});
export function waveFor(seed, wave){ // wave>=1
  const dirs=[0,1,2,3].map(dir=>{
    const threat = rngInt(seed,"wave-threat",`dir${dir}`,wave,0,2+wave);
    return { dir, threat,
      ground: threat, siege: wave>=3?rngInt(seed,"wave-siege",`dir${dir}`,wave,0,1):0,
      flyer: wave>=2?rngInt(seed,"wave-flyer",`dir${dir}`,wave,0,2):0,
      healer: wave>=4?rngInt(seed,"wave-healer",`dir${dir}`,wave,0,1):0 };
  });
  return { wave, dirs, durationSec: 180+wave*30 }; // 一局約3-6分鐘(wave1-6)
}
