// js/postfx.js — 動漫後期：Bloom/深度描邊/景深/分級/暗角/顆粒，四檔，失敗退回直接渲染
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
const TIERS=["off","low","mid","high"];
const CFG={off:{samples:0,bloom:0,edge:false,dof:false},low:{samples:0,bloom:.35,edge:false,dof:false},mid:{samples:2,bloom:.5,edge:true,dof:false},high:{samples:4,bloom:.75,edge:true,dof:true}};
export const GRADES={goldenHour:{s:[.86,.9,1.12],h:[1.1,1.02,.88],sat:1.12,con:1.06,exp:1},dayClear:{s:[.9,.95,1.1],h:[1.04,1.03,.98],sat:1.1,con:1.04,exp:1.05},dusk:{s:[.8,.82,1.18],h:[1.14,.96,.86],sat:1.15,con:1.08,exp:.95},neutral:{s:[1,1,1],h:[1,1,1],sat:1,con:1,exp:1}};
const Shader={uniforms:{tDiffuse:{value:null},tDepth:{value:null},resolution:{value:new THREE.Vector2(1,1)},cameraNear:{value:.1},cameraFar:{value:1200},time:{value:0},shadowTint:{value:new THREE.Vector3(1,1,1)},highlightTint:{value:new THREE.Vector3(1,1,1)},sat:{value:1},contrast:{value:1},exposure:{value:1},vignette:{value:.28},grain:{value:.015},edgeOn:{value:0},edgeWidth:{value:1},edgeStrength:{value:.85},edgeThreshold:{value:.045},edgeFadeNear:{value:65},edgeFadeFar:{value:90},edgeColor:{value:new THREE.Vector3(.12,.07,.14)},dofOn:{value:0},focusDist:{value:8},focusRange:{value:6},dofMaxBlur:{value:2.4}},
vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`uniform sampler2D tDiffuse,tDepth;uniform vec2 resolution;uniform float cameraNear,cameraFar,time,sat,contrast,exposure,vignette,grain,edgeOn,edgeWidth,edgeStrength,edgeThreshold,edgeFadeNear,edgeFadeFar,dofOn,focusDist,focusRange,dofMaxBlur;uniform vec3 shadowTint,highlightTint,edgeColor;varying vec2 vUv;
float linDepth(vec2 uv){float z=texture2D(tDepth,uv).x*2.-1.;return (2.*cameraNear*cameraFar)/(cameraFar+cameraNear-z*(cameraFar-cameraNear));}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453);}
void main(){vec2 px=1./resolution;float dC=(edgeOn>.5||dofOn>.5)?linDepth(vUv):1.;vec3 col=texture2D(tDiffuse,vUv).rgb;
if(dofOn>.5){float r=clamp(abs(dC-focusDist)/focusRange,0.,1.)*dofMaxBlur;if(r>.35){vec3 acc=col;float w=1.;for(int i=0;i<8;i++){float a=float(i)*2.399963;vec2 o=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/8.)*r*px;float ww=(linDepth(vUv+o)<dC-focusRange*.5)?0.:1.;acc+=texture2D(tDiffuse,vUv+o).rgb*ww;w+=ww;}col=acc/w;}}
if(edgeOn>.5){vec2 o=px*edgeWidth;float diff=max(abs(linDepth(vUv-vec2(o.x,0))-linDepth(vUv+vec2(o.x,0))),abs(linDepth(vUv+vec2(0,o.y))-linDepth(vUv-vec2(0,o.y))))/max(dC,.5);float e=smoothstep(edgeThreshold,edgeThreshold*2.5,diff)*(1.-smoothstep(edgeFadeNear,edgeFadeFar,dC));col=mix(col,edgeColor,e*edgeStrength);}
col*=exposure;float l=dot(col,vec3(.2126,.7152,.0722));col*=mix(vec3(1),shadowTint,1.-smoothstep(0.,.45,l));col*=mix(vec3(1),highlightTint,smoothstep(.35,1.2,l));l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,sat);col=max((col-.18)*contrast+.18,0.);
vec2 q=vUv-.5;col*=1.-vignette*smoothstep(.25,.85,dot(q,q)*2.2);col+=(hash(vUv*resolution)-.5)*grain;gl_FragColor=vec4(col,1.);}`};
// low檔唔用深度（edge/dof關）：綁dummy而非真depthTexture，否則samples=0時深度貼圖同時掛喺framebuffer又被取樣/殘留綁定，Bloom寫入readBuffer會觸發WebGL feedback loop警告
const DUMMY_DEPTH=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);DUMMY_DEPTH.needsUpdate=true;
class FXPass extends ShaderPass{constructor(){super(Shader);this.useDepth=false}render(r,w,read,dt,m){this.uniforms.tDepth.value=this.useDepth?read.depthTexture:DUMMY_DEPTH;this.uniforms.time.value=(this.uniforms.time.value+dt)%100;super.render(r,w,read,dt,m)}}
function defTier(){try{const q=new URLSearchParams(location.search).get("fx");if(TIERS.includes(q))return q;const s=localStorage.getItem("aeno.fx");if(TIERS.includes(s))return s}catch(e){}return(/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)||navigator.maxTouchPoints>1)?"low":"mid"}
export function createPostFX(renderer,scene,camera,opts={}){
let tier=opts.tier||defTier(),grade=opts.grade||"goldenHour",composer=null,bloom=null,fxPass=null,failed=false,ema=16,slow=0,last=performance.now();
function dispose(){if(composer){try{composer.renderTarget1.dispose();composer.renderTarget2.dispose()}catch(e){}}composer=bloom=fxPass=null}
function apply(){if(!fxPass)return;const u=fxPass.uniforms,g=GRADES[grade]||GRADES.neutral,c=CFG[tier];u.shadowTint.value.set(...g.s);u.highlightTint.value.set(...g.h);u.sat.value=g.sat;u.contrast.value=g.con;u.exposure.value=g.exp;u.edgeOn.value=c.edge?1:0;u.dofOn.value=c.dof?1:0;fxPass.useDepth=!!(c.edge||c.dof);const s=renderer.getSize(new THREE.Vector2()),pr=renderer.getPixelRatio();u.resolution.value.set(s.x*pr,s.y*pr);u.edgeWidth.value=Math.max(1.4,pr*1.15);u.cameraNear.value=camera.near;u.cameraFar.value=camera.far}
function build(){dispose();if(tier==="off"||failed)return;try{const pr=renderer.getPixelRatio(),s=renderer.getSize(new THREE.Vector2()),w=Math.max(1,s.x*pr|0),h=Math.max(1,s.y*pr|0);const rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:CFG[tier].samples});rt.depthTexture=new THREE.DepthTexture(w,h);composer=new EffectComposer(renderer,rt);composer.setPixelRatio(pr);composer.setSize(s.x,s.y);composer.addPass(new RenderPass(scene,camera));if(CFG[tier].bloom>0){bloom=new UnrealBloomPass(new THREE.Vector2(s.x*CFG[tier].bloom,s.y*CFG[tier].bloom),.32,.55,.92);composer.addPass(bloom)}fxPass=new FXPass();composer.addPass(fxPass);composer.addPass(new OutputPass());apply()}catch(e){console.warn("[postfx] 初始化失敗，退回直接渲染：",e);failed=true;dispose()}}
function setQuality(q,persist=true){if(!TIERS.includes(q))return;tier=q;failed=false;if(persist)try{localStorage.setItem("aeno.fx",q)}catch(e){}build()}
function governor(){const now=performance.now(),ms=now-last;last=now;if(ms>250)return;ema=ema*.95+ms*.05;if(ema>28)slow++;else slow=Math.max(0,slow-2);if(slow>120&&tier!=="off"){const n=TIERS[Math.max(0,TIERS.indexOf(tier)-1)];console.info(`[postfx] 幀率偏低 ${ema.toFixed(1)}ms，${tier}→${n}`);setQuality(n,false);slow=0;ema=16}}
build();
return{render(dt=.016){if(composer&&!failed){try{fxPass.uniforms.cameraNear.value=camera.near;fxPass.uniforms.cameraFar.value=camera.far;composer.render(dt);governor();return}catch(e){console.warn("[postfx] 渲染出錯，退回直接渲染：",e);failed=true;dispose()}}renderer.render(scene,camera);governor()},
resize(){if(!composer)return;const s=renderer.getSize(new THREE.Vector2());composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(s.x,s.y);if(bloom)bloom.setSize(s.x*CFG[tier].bloom,s.y*CFG[tier].bloom);apply()},
setQuality,getQuality:()=>failed?"off(失敗)":tier,setGrade(n){if(GRADES[n]){grade=n;apply()}},setFocus(d,r){if(fxPass){fxPass.uniforms.focusDist.value=d;if(r)fxPass.uniforms.focusRange.value=r}},
setLook(p={}){if(!fxPass)return;for(const k in p){if(k==="bloomStrength"&&bloom)bloom.strength=p[k];else if(k==="bloomThreshold"&&bloom)bloom.threshold=p[k];else if(fxPass.uniforms[k])fxPass.uniforms[k].value=p[k]}},dispose};
}
