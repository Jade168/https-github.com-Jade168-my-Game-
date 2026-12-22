// js/core34.js — v34 領地／放置核心／獸潮射擊（大綱優先序：公仔→領地→面板→放置→獸潮）
// 獨立存檔 aeno_v3_core34，唔郁舊存檔；AENO 真幣／登入／母鑰成套排最後，呢度只派測試分。
const KEY = "aeno_v3_core34";
const BUILDINGS = [
  { id:"house", name:"房屋", icon:"🏠", desc:"人口上限", base:{wood:60,stone:40} },
  { id:"farm", name:"農田", icon:"🌾", desc:"糧食產出", base:{wood:50} },
  { id:"lumber", name:"伐木場", icon:"🪵", desc:"木材產出", base:{wood:40,stone:20} },
  { id:"quarry", name:"採石場", icon:"🪨", desc:"石材產出", base:{wood:60} },
  { id:"ironmine", name:"鐵礦", icon:"⛏️", desc:"鐵產出", base:{wood:80,stone:60} },
  { id:"warehouse", name:"倉庫", icon:"📦", desc:"儲存上限", base:{wood:70,stone:50} },
  { id:"wall", name:"城牆", icon:"🧱", desc:"完整度100%觸發獸潮", base:{stone:90,iron:20} },
];
const RES = [["wood","木","🪵"],["stone","石","🪨"],["iron","鐵","🔩"],["food","糧","🌾"],["gold","金幣","🪙"]];
const BEASTS = [
  {name:"影狼", en:"Shadow Wolf", emoji:"🐺", hp:30, spd:14, dmg:4},
  {name:"岩豬", en:"Rock Boar", emoji:"🐗", hp:55, spd:9, dmg:7},
  {name:"疾風豹", en:"Gale Leopard", emoji:"🐆", hp:42, spd:20, dmg:5},
  {name:"甲蟲獸", en:"Beetle Beast", emoji:"🪲", hp:80, spd:7, dmg:9},
  {name:"獸王·夜魘", en:"Nightmare King", emoji:"👹", hp:260, spd:6, dmg:18, king:true},
];
let S = null;
function fresh(){ return {
  res:{wood:800,stone:800,iron:800,food:800,gold:2000},
  lv:{house:2,farm:1,lumber:1,quarry:1,ironmine:1,warehouse:1,wall:1},
  workers:4, wallPct:80, testPts:0, tideWins:0, tideCooldownUntil:0,
  lastTick:Date.now(), createdAt:Date.now()
};}
function load(){ try{ const r=localStorage.getItem(KEY); S=r?Object.assign(fresh(),JSON.parse(r)):fresh(); }catch{ S=fresh(); }
  S.res=Object.assign(fresh().res,S.res); S.lv=Object.assign(fresh().lv,S.lv);
  // 離線收益上限24小時，唔乘時間流速，只跟現實節拍
  const mins=Math.max(0,Math.min((Date.now()-S.lastTick)/60000,24*60));
  if(mins>1) produce(mins);
  S.lastTick=Date.now(); save(); }
function save(){ S.lastTick=Date.now(); try{localStorage.setItem(KEY,JSON.stringify(S));}catch{} }
const cap=()=>1000+500*(S.lv.warehouse-1);
const eraBonus=()=>{ const days=(Date.now()-S.createdAt)/86400000; return Math.max(0,0.5-days*0.01); }; // 時代加成封頂+50%逐漸降至0
function rates(){ const b=1+eraBonus(), g=id=>Math.pow(S.lv[id],0.65);
  return { wood:25*g("lumber")*b/60, stone:20*g("quarry")*b/60, iron:8*g("ironmine")*b/60,
           food:(35*g("farm")*b-20)/60, gold:10*g("house")/60 }; } // 每現實分鐘
function produce(mins){ const r=rates(), c=cap();
  for(const k in r) S.res[k]=Math.max(0,Math.min(k==="gold"?999999:c,S.res[k]+r[k]*mins)); }
function costOf(b){ const l=S.lv[b.id], m=Math.pow(1.35,l-1), o={};
  for(const k in b.base) o[k]=Math.ceil(b.base[k]*m); o.gold=Math.ceil(30*m); return o; }
const costText=c=>Object.entries(c).map(([k,v])=>`${RES.find(r=>r[0]===k)[2]}${v}`).join(" ");
const canAfford=c=>Object.entries(c).every(([k,v])=>S.res[k]>=v);
function pay(c){ for(const k in c) S.res[k]-=c[k]; }

// ---------- 面板（≤1/4畫面，可收起） ----------
let panel, bodyEl, resEl, mapCv;
function buildUI(){
  const btn=document.createElement("button"); btn.id="coreBtn"; btn.textContent="🏰 領地";
  btn.onclick=()=>{ panel.classList.toggle("open"); render(); };
  document.body.appendChild(btn);
  panel=document.createElement("section"); panel.id="corePanel";
  panel.innerHTML=`<div class="core-head"><b>🏰 領地 · 雪凛文明</b><span id="coreEra"></span>
    <button id="coreTide">🐺 獸潮</button><button id="coreClose">收起</button></div>
    <div id="coreRes"></div><div class="core-row"><canvas id="coreMap" width="120" height="84"></canvas>
    <div id="coreBody"></div></div>`;
  document.body.appendChild(panel);
  bodyEl=panel.querySelector("#coreBody"); resEl=panel.querySelector("#coreRes"); mapCv=panel.querySelector("#coreMap");
  panel.querySelector("#coreClose").onclick=()=>panel.classList.remove("open");
  panel.querySelector("#coreTide").onclick=startTide;
}
function drawMap(){ const x=mapCv.getContext("2d"); x.fillStyle="#0a0f22"; x.fillRect(0,0,120,84);
  x.fillStyle="#2f6b33"; x.beginPath(); x.ellipse(60,42,34+S.lv.house*2,24+S.lv.house,0,0,7); x.fill();
  x.strokeStyle="#ffd76a"; x.lineWidth=3; x.beginPath(); x.ellipse(60,42,34+S.lv.house*2,24+S.lv.house,0,0,7); x.stroke();
  x.font="14px sans-serif"; x.fillText("🏠",52,40); x.fillText("🧱",52,72); x.fillText("👧🏻",64,52);
  x.fillStyle="#fff"; x.font="9px sans-serif"; x.fillText(`城牆${Math.floor(S.wallPct)}%`,40,12); }
function render(){ if(!panel) return;
  panel.querySelector("#coreEra").textContent=`時代加成+${Math.round(eraBonus()*100)}% · 工人${S.workers} · 測試分${S.testPts}(不可兌換)`;
  resEl.innerHTML=RES.map(([k,n,i])=>`<span>${i}${n} ${Math.floor(S.res[k])}${k!=="gold"?"/"+cap():""}</span>`).join("");
  const r=rates();
  bodyEl.innerHTML=`<div class="core-rates">產出/分鐘 🪵${r.wood.toFixed(1)} 🪨${r.stone.toFixed(1)} 🔩${r.iron.toFixed(1)} 🌾${r.food.toFixed(1)} 🪙${r.gold.toFixed(1)}</div>`+
   BUILDINGS.map(b=>{ const c=costOf(b), max=S.lv[b.id]>=100;
     return `<div class="core-b"><span>${b.icon}${b.name} Lv.${S.lv[b.id]}<small>${b.desc}</small></span>
     <button data-up="${b.id}" ${max||!canAfford(c)?"disabled":""}>${max?"滿級":"升級 "+costText(c)}</button></div>`;}).join("")+
   `<div class="core-b"><span>🔧 修復城牆<small>完整度${Math.floor(S.wallPct)}%→100%先觸發獸潮</small></span>
     <button id="coreRepair" ${S.wallPct>=100||S.res.stone<40?"disabled":""}>修復 🪨40</button></div>`;
  bodyEl.querySelectorAll("[data-up]").forEach(el=>el.onclick=()=>{ const b=BUILDINGS.find(x=>x.id===el.dataset.up), c=costOf(b);
    if(!canAfford(c)||S.lv[b.id]>=100) return; pay(c); S.lv[b.id]++;
    if(b.id==="house") S.workers=4+(S.lv.house-2)*2;
    if(b.id==="wall") S.wallPct=Math.min(100,S.wallPct+25);
    save(); render(); toast34(`${b.icon}${b.name} 升到 Lv.${S.lv[b.id]}`); });
  const rep=bodyEl.querySelector("#coreRepair");
  if(rep) rep.onclick=()=>{ if(S.res.stone<40) return; S.res.stone-=40; S.wallPct=Math.min(100,S.wallPct+20); save(); render();
    if(S.wallPct>=100) toast34("🧱 城牆100%！獸潮將至，撳「獸潮」上城牆射擊！"); };
  const tideBtn=panel.querySelector("#coreTide");
  const cd=Math.ceil((S.tideCooldownUntil-Date.now())/1000);
  tideBtn.disabled=S.wallPct<100||cd>0;
  tideBtn.textContent=S.wallPct<100?`🐺 獸潮(牆${Math.floor(S.wallPct)}%)`:cd>0?`🐺 冷卻${cd}s`:"🐺 獸潮出擊!";
  drawMap();
}
function toast34(m){ const t=document.getElementById("toast"); if(t){t.textContent=m;t.className="show ok";setTimeout(()=>t.className="",2600);} }

// ---------- 獸潮真射擊：上城牆第三身瞄準 ----------
let tide=null;
function startTide(){ if(S.wallPct<100||Date.now()<S.tideCooldownUntil||tide) return;
  panel.classList.remove("open");
  const wrap=document.createElement("div"); wrap.id="tideWrap";
  wrap.innerHTML=`<canvas id="tideCv"></canvas>
    <div id="tideHud"><span id="tideInfo"></span><button id="tideQuit">撤退</button></div>
    <div id="tideWarcry"></div><button id="tideFire">🔫 射擊</button>`;
  document.body.appendChild(wrap);
  const cv=wrap.querySelector("#tideCv"), ctx=cv.getContext("2d");
  const resize=()=>{cv.width=innerWidth;cv.height=innerHeight;}; resize(); addEventListener("resize",resize);
  tide={wrap,cv,ctx,beasts:[],shots:[],aim:{x:innerWidth/2,y:innerHeight/3},wall:100,kills:0,
        wave:0,spawned:0,total:14+S.tideWins*2,t0:Date.now(),last:performance.now(),dmgMul:1,over:false,resize};
  // 戰吼：跟讀獸名（打字或語音），啱就標記弱點+增傷
  const wc=wrap.querySelector("#tideWarcry");
  const beast=BEASTS[Math.floor(Math.random()*4)];
  wc.innerHTML=`📣 戰吼跟讀：<b>${beast.name} ${beast.en}</b>
    <input id="wcInput" placeholder="打獸名/英文" autocomplete="off"><button id="wcBtn">喊!</button>
    <button id="wcMic">🎤</button>`;
  const shout=txt=>{ const ok=txt&& (txt.includes(beast.name)||txt.toLowerCase().includes(beast.en.toLowerCase().split(" ").pop()));
    if(ok){ tide.dmgMul=1.5; wc.innerHTML="📣 戰吼成功！弱點標記，傷害+50%"; }
    else wc.innerHTML="📣 戰吼未中，照打都得（唔係通關門檻）"; };
  wc.querySelector("#wcBtn").onclick=()=>shout(wc.querySelector("#wcInput").value.trim());
  wc.querySelector("#wcMic").onclick=()=>{ const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){ toast34("呢部機唔支援語音跟讀，用打字啦"); return; }
    const r=new SR(); r.lang="en-US"; r.onresult=e=>shout(e.results[0][0].transcript); r.start(); };
  const aimAt=e=>{ const p=e.touches?e.touches[0]:e; tide.aim.x=p.clientX; tide.aim.y=p.clientY; };
  cv.addEventListener("pointermove",aimAt); cv.addEventListener("pointerdown",e=>{aimAt(e); fire();});
  wrap.querySelector("#tideFire").addEventListener("pointerdown",e=>{e.preventDefault(); fire();});
  wrap.querySelector("#tideQuit").onclick=()=>endTide(false,true);
  requestAnimationFrame(tideLoop);
}
function fire(){ if(!tide||tide.over) return; const now=Date.now();
  if(now-(tide.lastShot||0)<220) return; tide.lastShot=now;
  tide.shots.push({x:tide.aim.x,y:tide.aim.y,t:now});
  // 命中判定：準星最近嘅獸，距離內先中；弱點(頭部)增傷
  let best=null,bd=1e9;
  for(const b of tide.beasts){ const d=Math.hypot(b.x-tide.aim.x,b.y-tide.aim.y); if(d<bd){bd=d;best=b;} }
  if(best&&bd<best.r+14){ const weak=tide.aim.y<best.y-best.r*0.3;
    best.hp-=Math.round((weak?26:16)*tide.dmgMul); best.flash=now;
    if(best.hp<=0){ tide.kills++; tide.beasts=tide.beasts.filter(x=>x!==best);
      if(best.king){ S.testPts+=50; toast34("👑 擊殺獸王！測試分+50（真AENO安全套完成先派）"); } } }
}
function spawnBeast(){ const king=tide.spawned===tide.total-1;
  const t=king?BEASTS[4]:BEASTS[Math.floor(Math.random()*4)];
  const scale=1+S.tideWins*0.15;
  tide.beasts.push({...t,hp:Math.round(t.hp*scale),maxhp:Math.round(t.hp*scale),
    x:40+Math.random()*(innerWidth-80),y:-30,r:king?44:30+Math.random()*10,flash:0});
  tide.spawned++; }
function tideLoop(now){ if(!tide) return; const dt=Math.min(0.05,(now-tide.last)/1000); tide.last=now;
  const {ctx,cv}=tide, W=cv.width,H=cv.height, wallY=H*0.78;
  if(tide.spawned<tide.total && now-(tide.lastSpawn||0)>900 && tide.beasts.length<7){ spawnBeast(); tide.lastSpawn=now; }
  for(const b of tide.beasts){ b.y+=b.spd*dt*(H/700); b.x+=Math.sin(now/600+b.maxhp)*0.4;
    if(b.y>wallY-10){ tide.wall-=b.dmg; b.y=wallY-40; b.hp-=999; tide.beasts=tide.beasts.filter(x=>x!==b); } }
  // 畫面：荒野→領地→城牆→雪凛背影(第三身)
  const sky=ctx.createLinearGradient(0,0,0,H); sky.addColorStop(0,"#1b2550"); sky.addColorStop(.6,"#7a4a6b"); sky.addColorStop(1,"#2f6b33");
  ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
  ctx.fillStyle="rgba(0,0,0,.45)"; ctx.fillRect(0,0,W,wallY*0.25); // 非領土黑影
  ctx.fillStyle="#3d7a3a"; ctx.fillRect(0,wallY-60,W,60);
  ctx.font="26px sans-serif"; ctx.fillText("🌲",20,wallY-30); ctx.fillText("🌲",W-50,wallY-30); ctx.fillText("🏠",W*0.15,wallY-35);
  for(const b of tide.beasts){ ctx.font=`${b.r*1.7}px sans-serif`; ctx.textAlign="center";
    if(Date.now()-b.flash<90){ ctx.fillStyle="rgba(255,80,80,.5)"; ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,7); ctx.fill(); }
    ctx.fillText(b.emoji,b.x,b.y+b.r*0.6);
    ctx.fillStyle="#000a"; ctx.fillRect(b.x-b.r,b.y-b.r-14,b.r*2,6);
    ctx.fillStyle=b.king?"#ff5f7e":"#46e6a0"; ctx.fillRect(b.x-b.r,b.y-b.r-14,b.r*2*Math.max(0,b.hp/b.maxhp),6);
    ctx.fillStyle="#fff"; ctx.font="11px sans-serif"; ctx.fillText(b.name,b.x,b.y-b.r-18); }
  ctx.textAlign="left";
  ctx.fillStyle="#5b6470"; ctx.fillRect(0,wallY,W,H-wallY);
  ctx.fillStyle="#39404d"; for(let x=0;x<W;x+=46) ctx.fillRect(x,wallY,40,14);
  ctx.font="64px sans-serif"; ctx.textAlign="center"; ctx.fillText("👧🏻",W/2,H-40); // 雪凛上城牆背影
  ctx.font="30px sans-serif"; ctx.fillText("🔫",W/2+44,H-70); ctx.textAlign="left";
  // 準星
  ctx.strokeStyle="#ffd76a"; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(tide.aim.x,tide.aim.y,18,0,7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tide.aim.x-26,tide.aim.y); ctx.lineTo(tide.aim.x+26,tide.aim.y);
  ctx.moveTo(tide.aim.x,tide.aim.y-26); ctx.lineTo(tide.aim.x,tide.aim.y+26); ctx.stroke();
  tide.shots=tide.shots.filter(s=>Date.now()-s.t<120);
  ctx.strokeStyle="#ffe9a8"; for(const s of tide.shots){ ctx.beginPath(); ctx.moveTo(W/2+44,H-90); ctx.lineTo(s.x,s.y); ctx.stroke(); }
  const secs=Math.floor((Date.now()-tide.t0)/1000);
  tide.wrap.querySelector("#tideInfo").textContent=
    `🧱城牆${Math.max(0,Math.round(tide.wall))}% · 擊殺${tide.kills}/${tide.total} · ${secs}s · 傷害x${tide.dmgMul}`;
  if(tide.wall<=0) return endTide(false);
  if(tide.spawned>=tide.total && tide.beasts.length===0) return endTide(true);
  if(secs>300) return endTide(tide.wall>0); // 3-5分鐘上限
  requestAnimationFrame(tideLoop);
}
function endTide(win,quit){ if(!tide||tide.over) return; tide.over=true;
  const kills=tide.kills; removeEventListener("resize",tide.resize); tide.wrap.remove(); tide=null;
  S.wallPct=win?70:35; S.tideCooldownUntil=Date.now()+120000; // 冷卻防刷
  if(win&&!quit){ S.tideWins++; S.testPts+=20+kills; S.res.gold+=100; S.res.food+=60;
    toast34(`🏆 守城成功！測試分+${20+kills} 金幣+100 糧+60`); }
  else toast34(quit?"撤退，城牆受損要修復":"💥 城牆失守，修復再戰");
  save(); render(); }

load(); buildUI(); render();
setInterval(()=>{ produce(1/60); save(); if(panel.classList.contains("open")) render(); },1000);
window.__aenoCore34=()=>({wallPct:S.wallPct,testPts:S.testPts,tideWins:S.tideWins,lv:{...S.lv}});
