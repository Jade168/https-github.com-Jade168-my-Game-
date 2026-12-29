// js/env.js — v141 共用明亮日間環境（AI Studio 海岸標準推廣）
// A 共用光影引擎 + B 逐地形色板。只管畫面：唔改玩法/存檔/AENO率/牆樹位置。
// 主城唔用呢度換四季色，只用 mainExposure141 校準曝光（保留四季身份+40 billboard雲）。
import * as THREE from "three";

export const ENV141 = Object.freeze({
  sea:     { top:0x1c7be3, mid:0x5cb8fa, horizon:0xd6f0ff, fog:0xd6f0ff, fogDensity:0.0048, ground:0xf2d492, hemiSky:0xaad6ff, hemiGround:0xe8cf8a, sun:0xfff3df, exposure:1.08, rim:0xffd6ec },
  river:   { top:0x2282e8, mid:0x66bffa, horizon:0xdcf3ff, fog:0xd8f0e8, fogDensity:0.0065, ground:0x6fbf73, hemiSky:0xaad6ff, hemiGround:0x5f9e6e, sun:0xfff3df, exposure:1.08, rim:0xc8ffe8 },
  forest:  { top:0x1e6fd9, mid:0x5fb2f2, horizon:0xd8f3e2, fog:0xcfead8, fogDensity:0.0078, ground:0x3f9e4d, hemiSky:0xbfe3ff, hemiGround:0x2e6b3e, sun:0xfff7e0, exposure:1.10, rim:0xbfffd0 },
  mountain:{ top:0x1b62c4, mid:0x5aa7ea, horizon:0xe2eef8, fog:0xdceaf4, fogDensity:0.0068, ground:0x7d9b7a, hemiSky:0xbfe3ff, hemiGround:0x6b7a6e, sun:0xfff3df, exposure:1.08, rim:0xd6ecff },
  desert:  { top:0x1f7fe0, mid:0x74c4f7, horizon:0xfff0cf, fog:0xf7e3b8, fogDensity:0.0050, ground:0xe8c47a, hemiSky:0xaad6ff, hemiGround:0xe8c47a, sun:0xfff7e0, exposure:1.06, rim:0xffe4b8 },
  volcano: { top:0x2a5fb8, mid:0x7aa8dd, horizon:0xf2d9c4, fog:0xe8d2c0, fogDensity:0.0060, ground:0x6b5a52, hemiSky:0xaac8ee, hemiGround:0x7a5a4a, sun:0xffe8cc, exposure:1.08, rim:0xffc8a8 },
  snow:    { top:0x2b7de0, mid:0x7fc4f5, horizon:0xeaf6ff, fog:0xe2f0fa, fogDensity:0.0052, ground:0xeaf4ff, hemiSky:0xcfe8ff, hemiGround:0xbdd2e8, sun:0xfff3df, exposure:1.04, rim:0xd6ecff },
  grass:   { top:0x1e7fe6, mid:0x63bdf7, horizon:0xe4f5d8, fog:0xd8eed0, fogDensity:0.0052, ground:0x8fce62, hemiSky:0xaad6ff, hemiGround:0x5da244, sun:0xfff7e0, exposure:1.08, rim:0xd8ffc8 },
  arena:   { top:0x1e7fe6, mid:0x63bdf7, horizon:0xeaf6ff, fog:0xdceef8, fogDensity:0.0045, ground:0x8fce62, hemiSky:0xbfe3ff, hemiGround:0x7a9a6a, sun:0xfff3df, exposure:1.05, rim:0xffd6ec },
});
export function envPreset141(id){ return ENV141[id] || ENV141.forest; }
// 主城曝光校準：四季原值 0.66-0.74 太沉（海軍藍），+0.10 封頂 0.84，唔換四季色
export function mainExposure141(seasonExposure){
  const e = Number(seasonExposure);
  if(!Number.isFinite(e)) return 0.80;
  return Math.min(0.84, Math.max(0.72, e + 0.10));
}
export function isSoftwareGl141(){
  try{
    const gl=document.createElement("canvas").getContext("webgl2");
    if(!gl) return true;
    const ext=gl.getExtension("WEBGL_debug_renderer_info");
    const gpu=String(gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||"");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }catch{ return false; }
}
// 統一 renderer：ACES + sRGB + pixel 1.25 + 軟件降級（關影、pixel1、唔換走天空水面）
export function applyRenderer141(renderer, preset, soft){
  renderer.setPixelRatio(soft?1:Math.min(1.25, (typeof devicePixelRatio!=="undefined"?devicePixelRatio:1)||1));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=(preset&&preset.exposure)||1.08;
  renderer.shadowMap.enabled=!soft;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  return renderer;
}
export function makeSun141(preset, sunDir, soft, shadowSize=1024){
  const sun=new THREE.DirectionalLight((preset&&preset.sun)||0xfff3df, 2.9);
  const d=sunDir?sunDir.clone().normalize():new THREE.Vector3(0.96,0.28,0).normalize();
  sun.position.set(d.x*34, d.y*34+8, d.z*34);
  if(!soft){
    sun.castShadow=true; sun.shadow.mapSize.set(shadowSize,shadowSize);
    const b=16;
    sun.shadow.camera.left=-b; sun.shadow.camera.right=b;
    sun.shadow.camera.top=b; sun.shadow.camera.bottom=-b;
    sun.shadow.camera.near=2; sun.shadow.camera.far=90;
    sun.shadow.radius=2.5; sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.02;
  }
  sun.userData.sharedEnv=true;
  return sun;
}
// 明亮日間天空穹頂：深藍頂 + 大白雲 fbm（mask 唔雙重疊，主城唔用呢個）
export function makeSkyDome141(preset, sunDir, radius=240){
  const p=preset||ENV141.sea;
  const mat=new THREE.ShaderMaterial({
    uniforms:{
      uTop:{value:new THREE.Color(p.top)}, uMid:{value:new THREE.Color(p.mid)},
      uHorizon:{value:new THREE.Color(p.horizon)},
      uSunDir:{value:(sunDir?sunDir.clone():new THREE.Vector3(0.96,0.28,0)).normalize()},
      uSunCol:{value:new THREE.Color(p.sun||0xfff3df)}, uTime:{value:0}
    },
    vertexShader:`varying vec3 vDir; void main(){ vDir=normalize(position);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader:`uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon;
      uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uTime; varying vec3 vDir;
      float h141(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
      float n141(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
        return mix(mix(h141(i),h141(i+vec2(1.0,0.0)),u.x),mix(h141(i+vec2(0.0,1.0)),h141(i+vec2(1.0,1.0)),u.x),u.y); }
      float fbm141(vec2 p){ float s=0.0,a=0.5;
        for(int i=0;i<4;i++){ s+=a*n141(p); p=p*2.04+vec2(1.7,9.2); a*=0.5; } return s; }
      void main(){
        vec3 d=normalize(vDir); float y=clamp(d.y,0.0,1.0);
        vec3 col=mix(uHorizon,uMid,smoothstep(0.0,0.08,y));
        col=mix(col,uTop,smoothstep(0.04,0.26,y)); // v141深藍入畫，唔好得地平線淡色
        float sunDot=max(dot(d,normalize(uSunDir)),0.0);
        col+=uSunCol*(pow(sunDot,12.0)*0.22+pow(sunDot,72.0)*0.40);
        col+=vec3(1.15,1.12,1.02)*smoothstep(0.9962,0.9990,sunDot)*1.1;
        if(d.y>0.015){
          vec2 cuv=d.xz/(d.y+0.24)*2.75+vec2(uTime*0.008,-uTime*0.003); // v142細雲多朵，唔一嚿遮天
          float cl=fbm141(cuv); float det=fbm141(cuv*2.35-vec2(uTime*0.012,1.7));
          float density=cl*0.72+det*0.28;
          float horizonMask=smoothstep(0.015,0.095,y)*(1.0-smoothstep(0.40,0.72,y));
          float mask=smoothstep(0.54,0.70,density)*horizonMask; // v142雲覆蓋收細，留藍天
          float lit=smoothstep(-0.08,0.14,fbm141(cuv+vec2(0.06,0.08))-cl+0.08);
          vec3 cloudCol=mix(vec3(0.78,0.90,1.04),vec3(1.20,1.20,1.22),clamp(lit*0.75+0.25,0.0,1.0));
          col=mix(col,cloudCol,mask*0.85);
        }
        col=mix(col,uHorizon*1.04,(1.0-smoothstep(0.0,0.075,abs(d.y)))*0.45);
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side:THREE.BackSide, depthWrite:false, fog:false
  });
  const dome=new THREE.Mesh(new THREE.SphereGeometry(radius,36,24),mat);
  dome.renderOrder=-2; dome.frustumCulled=false; dome.name="skyDome141";
  dome.userData.sharedEnv=true;
  return dome;
}
export function markSharedEnv141(root){
  if(!root) return root;
  root.traverse?.(o=>{ o.userData.sharedEnv=true;
    if(o.geometry) o.geometry.userData.sharedEnv=true;
    const ms=Array.isArray(o.material)?o.material:(o.material?[o.material]:[]);
    ms.forEach(m=>{ if(m) m.userData.sharedEnv=true; }); });
  return root;
}
