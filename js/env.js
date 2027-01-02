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

// v146 起伏地形：一個高度來源。中央玩法走廊壓平保判定，中遠景/邊緣丘陵坡地凹地。
// Peter 2026-12-30：唔好大平原、山唔好錐體、獸潮唔好圓圈圖。
const AMP146={sea:0.9,river:1.1,forest:1.5,mountain:2.6,desert:1.4,volcano:2.0,snow:1.6,grass:1.3,arena:1.2,tide:1.8};
function hash146(x,z,s){ let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(s|0,974634211); h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; }
function noise146(x,z,s){ const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz;
  const u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
  const a=hash146(ix,iz,s),b=hash146(ix+1,iz,s),c=hash146(ix,iz+1,s),d=hash146(ix+1,iz+1,s);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }
function fbm146(x,z,s){ return noise146(x,z,s)*0.55+noise146(x*2.3+7,z*2.3+3,s+31)*0.30+noise146(x*5.1+13,z*5.1+9,s+57)*0.15; }
const sstep146=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
export function terrainHeight146(terrain,x,z,seed=146){
  if(!Number.isFinite(x)||!Number.isFinite(z)) return 0;
  const amp=AMP146[terrain]??1.3;
  // 玩法走廊：|x|<7 且 z 在 -52..24 壓到近平，只留微起伏貼地感
  const corridor=(1-sstep146(6,15,Math.abs(x)))*(terrain==="sea"?sstep146(2,9,z):1);
  let h=(fbm146(x/13,z/13,seed)-0.5)*2*amp;
  h+=(fbm146(x/5.5+40,z/5.5,seed+9)-0.5)*amp*0.55;
  // 邊緣/遠景抬升：兩側丘陵 + 北面遠坡，望出去有層次
  h+=sstep146(14,44,Math.abs(x))*amp*1.15;
  h+=sstep146(-18,-52,z)*amp*(terrain==="sea"?0.15:0.9);
  h+=sstep146(24,52,z)*amp*0.55;
  if(terrain==="sea"){ // 沙灘向海緩降，兩側沙丘，岸線 z~4 近零
    h=sstep146(4,20,z)*(0.35+fbm146(x/9,z/9,seed)*0.9)+sstep146(13,34,Math.abs(x))*1.5*(0.5+fbm146(x/7,z/7,seed+3));
    if(z<4) h=-0.25-(4-z)*0.03;
  }
  if(terrain==="river"){ // 河道凹地 z~-6，兩岸抬高
    const bank=sstep146(2.5,9,Math.abs(z+6));
    h=h*bank+bank*0.55-(1-bank)*0.35;
  }
  if(terrain==="mountain") h+=sstep146(-8,-40,z)*2.4+sstep146(16,40,Math.abs(x))*1.8;
  if(terrain==="tide") h+=sstep146(-6,-42,z)*2.2+sstep146(16,40,Math.abs(x))*1.6;
  return h*(1-corridor*0.88)+Math.sin(x*0.35+seed)*Math.cos(z*0.3)*0.05*corridor;
}
// 起伏地面網格：頂點色按高度/坡度分層（低深、高淺、陡岩色），同 height 函數同一來源
export function makeUndulatingGround146(terrain,material,seed=146,size=150,seg=72){
  const geo=new THREE.PlaneGeometry(size,size,seg,seg);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position, colors=new Float32Array(pos.count*3);
  const base=new THREE.Color((ENV141[terrain]||ENV141.forest).ground);
  // v146有貼圖時頂點色只做明暗變化，唔同貼圖地色重複相乘變黑綠
  const low=material.map?new THREE.Color(0x9aa79a):base.clone().multiplyScalar(0.82);
  const high=material.map?new THREE.Color(0xffffff):base.clone().lerp(new THREE.Color(0xffffff),0.30);
  const rock=new THREE.Color(terrain==="sea"||terrain==="desert"?0xc9a96a:0x7d8590);
  const c=new THREE.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=terrainHeight146(terrain,x,z,seed);
    pos.setY(i,y);
    const slope=Math.abs(terrainHeight146(terrain,x+1.2,z,seed)-y)+Math.abs(terrainHeight146(terrain,x,z+1.2,seed)-y);
    c.copy(low).lerp(high,Math.max(0,Math.min(1,0.5+y/3.2)));
    if(slope>0.55) c.lerp(rock,Math.min(0.75,(slope-0.55)*1.1));
    colors[i*3]=c.r; colors[i*3+1]=c.g; colors[i*3+2]=c.b;
  }
  geo.setAttribute("color",new THREE.BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mat=material.clone(); mat.vertexColors=true; mat.color=new THREE.Color(0xffffff); // v146頂點色已係地色,材質色唔再乘一次變黑
  const mesh=new THREE.Mesh(geo,mat);
  mesh.receiveShadow=true; mesh.name="ground146";
  return mesh;
}
// 山脊：拉長抖動多面體+頂點色岩層/雪頂，唔係錐體。回傳 mesh，caller 擺位。
export function makeRidge146(w,h,d,seed=1,snow=true,palette=null){
  // Smooth FBM mountain ridge with natural rock/moss/strata/snow slope shading
  let s=seed*7919+13; const rnd=()=>{ s=(s*16807)%2147483647; return s/2147483647; };
  const NX=28, NZ=12;
  const P=palette||{base:0x4b5d54,mid:0x6e7b86,high:0x8b95a1,band:0x9f8b73,snow:0xf4f8fc};
  const cBase=new THREE.Color(P.base), cMid=new THREE.Color(P.mid), cHigh=new THREE.Color(P.high), cBand=new THREE.Color(P.band), cSnow=new THREE.Color(P.snow);
  const geo=new THREE.PlaneGeometry(w,d,NX,NZ);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position, cols=new Float32Array(pos.count*3), c=new THREE.Color();
  const ridgeFreq=1.3+rnd()*1.1, phaseA=seed*0.7+rnd()*2.0, phaseB=seed*1.3+rnd()*3.0;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i);
    const u=x/w+0.5, v=z/d+0.5;
    const ex=Math.pow(Math.sin(Math.max(0,Math.min(1,u))*Math.PI),0.72);
    const ez=Math.pow(Math.sin(Math.max(0,Math.min(1,v))*Math.PI),1.28);
    const env=ex*ez;
    const n1=fbm146(x*0.095+phaseA,z*0.095+phaseB,seed);
    const n2=fbm146(x*0.24-phaseB,z*0.24+phaseA,seed+7);
    const crest=0.58+0.42*Math.sin(u*Math.PI*ridgeFreq+phaseA)*0.5+0.25*Math.cos(u*Math.PI*ridgeFreq*2.1+phaseB);
    const ridged=1-Math.abs(n1*2-1)*0.72;
    const normH=Math.max(0,Math.min(1.18,env*(0.42+0.58*ridged)*(0.72+0.48*crest)+(n2-0.5)*0.16*env));
    const y=normH*h-h*0.48;
    pos.setY(i,y);
    // Natural altitude + strata color blend
    const hT=Math.max(0,Math.min(1,normH));
    c.copy(cBase).lerp(cMid,Math.min(1,hT*1.6)).lerp(cHigh,Math.max(0,(hT-0.45)*1.4));
    const strata=Math.sin(hT*18+n2*2.2+seed*0.4);
    if(strata>0.55&&hT>0.18&&hT<0.85) c.lerp(cBand,0.32*(strata-0.55));
    if(snow&&hT>0.84){
      const sAmt=Math.max(0,Math.min(1,(hT-0.84+(n2-0.5)*0.06)*4.8));
      c.lerp(cSnow,sAmt*0.66);
    }
    cols[i*3]=c.r; cols[i*3+1]=c.g; cols[i*3+2]=c.b;
  }
  geo.setAttribute("color",new THREE.BufferAttribute(cols,3));
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:false,roughness:0.94,metalness:0.02,side:THREE.DoubleSide}));
  mesh.castShadow=true; mesh.receiveShadow=true; mesh.name="ridge146";
  return mesh;
}
