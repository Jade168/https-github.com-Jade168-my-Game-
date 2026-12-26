// 命令驗證器+內置指揮官:AI/規則只出建議,驗證先執行,原子,CP封頂。
export const CP_MAX = 6;
export const ORDER_COST = Object.freeze({ deploy:2, repair:2, gate:1, focus:1, retreat:1, build_trap:3 });
const TARGETS = Object.freeze(["siege","flyer","healer","king","any"]);
// state:{cpLeft, squads:[{id,alive}], dirs:4} 4顯示=4數據
export function validateOrders(state, orders){
  if (!Array.isArray(orders) || orders.length>12) return { ok:false, reason:"orders array<=12" };
  let cp = state.cpLeft; const seenTx=new Set(state.txIds||[]);
  for (const o of orders){
    if (!o || typeof o!=="object") return {ok:false,reason:"order object"};
    if (!(o.type in ORDER_COST)) return {ok:false,reason:`bad type ${o.type}`};
    if (!Number.isInteger(o.dir)||o.dir<0||o.dir>3) return {ok:false,reason:"dir 0..3"};
    if (o.target!==undefined && !TARGETS.includes(o.target)) return {ok:false,reason:"bad target"};
    if (o.squad!==undefined && !state.squads.some(s=>s.id===o.squad&&s.alive)) return {ok:false,reason:"squad dead/unknown"};
    if (typeof o.txId!=="string"||!o.txId||seenTx.has(o.txId)) return {ok:false,reason:"txId dup/missing"};
    seenTx.add(o.txId);
    cp -= ORDER_COST[o.type];
    if (cp<0) return {ok:false,reason:"CP exceeded"};
    for (const k of Object.keys(o)) if(!["type","dir","squad","target","txId"].includes(k)) return {ok:false,reason:`unknown field ${k}`};
  }
  return { ok:true, cpLeft:cp, orders };
}
// 內置:只報警+集火建議,唔自動用資源(唔出deploy/repair/build_trap)
export function builtinCommander(view){ // view:{dirs:[{threat,siege,flyer,healer}]}
  const orders=[]; let n=0;
  view.dirs.forEach((d,dir)=>{
    const target = d.siege>0?"siege":d.flyer>0?"flyer":d.healer>0?"healer":null;
    if (target && orders.length<CP_MAX) orders.push({type:"focus",dir,target,txId:`builtin-${dir}-${n++}`});
  });
  return { alerts: view.dirs.map((d,dir)=>({dir,threat:d.threat})).filter(a=>a.threat>0), orders };
}
