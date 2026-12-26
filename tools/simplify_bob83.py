#!/usr/bin/env python3
# v86 Bob模型離線處理（源頭控面版）：.pipe已降segs/rings/remesh/重複件數，
# 呢度只做剝燈光/相機/transmission等擴展、材質烘vertex color、合併1個mesh、
# 生成box投影UV（手繪程序貼圖用）；網格聚類decimate只作輕微保底：
# 源頭面數超預算先壓到預算（v86實測壓幅0-27%，v83係62-67%），唔再靠事後壓面。
# 用法: python3 tools/simplify_bob83.py <bob glb目錄> <輸出目錄>
import json,struct,os,sys
import numpy as np
TARGETS={'cottage':2900,'warehouse':2900,'lab_workshop':2900,'pine_tree':1300,'shrub':1300,
 'crop_wheat':1300,'crop_pumpkin':1300,'wolf':2500,'fox':3000,'worker':3800}
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(path):
 d=open(path,'rb').read(); ln=struct.unpack('<I',d[12:16])[0]
 j=json.loads(d[20:20+ln]); off=20+ln; bln=struct.unpack('<I',d[off:off+4])[0]
 return j,d[off+8:off+8+bln]
def acc(j,binb,i):
 a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
 dt=CT[a['componentType']]; n=NC[a['type']]
 arr=np.frombuffer(binb,dtype=dt,count=a['count']*n,offset=bv.get('byteOffset',0)+a.get('byteOffset',0))
 return arr.reshape(a['count'],n).copy(),a
def merged(j,binb):
 P=[];N=[];C=[];J=[];W=[];I=[];base=0;skinned=False
 for mesh in j['meshes']:
  for prim in mesh['primitives']:
   at=prim['attributes']
   p,_=acc(j,binb,at['POSITION']); n,_=acc(j,binb,at['NORMAL'])
   idx,_=acc(j,binb,prim['indices']); idx=idx.reshape(-1).astype(np.int64)
   mat=j['materials'][prim['material']] if 'material' in prim else {}
   bc=np.array(mat.get('pbrMetallicRoughness',{}).get('baseColorFactor',[1,1,1,1])[:3],dtype=np.float64)
   em=np.array(mat.get('emissiveFactor',[0,0,0]),dtype=np.float64)
   es=mat.get('extensions',{}).get('KHR_materials_emissive_strength',{}).get('emissiveStrength',1)
   col=np.clip(bc+em*min(es,1.0)*0.55,0,1)  # 發光窗/招牌烘入vertex color，唔用transmission
   P.append(p.astype(np.float64));N.append(n.astype(np.float64))
   C.append(np.tile(col,(len(p),1)))
   if 'JOINTS_0' in at:
    skinned=True; jj,_=acc(j,binb,at['JOINTS_0']); ww,_=acc(j,binb,at['WEIGHTS_0'])
    J.append(jj.astype(np.int64));W.append(ww.astype(np.float64))
   else:
    J.append(np.zeros((len(p),4),dtype=np.int64));W.append(np.zeros((len(p),4)))
   I.append(idx+base);base+=len(p)
 return (np.vstack(P),np.vstack(N),np.vstack(C),np.vstack(J),np.vstack(W),np.concatenate(I),skinned)
def decimate(P,N,C,J,W,I,target,skinned,nk=0.6):
 # 二分網格尺寸，聚類鍵=格+顏色+法線方向(+骨骼主關節)，保色界/平面/蒙皮分區
 span=P.max(0)-P.min(0); diag=float(np.linalg.norm(span)) or 1
 lo,hi=diag/400,diag/4; best=None
 for _ in range(22):
  cell=(lo+hi)/2
  grid=np.floor((P-P.min(0))/cell).astype(np.int64)
  ckey=np.round(C*12).astype(np.int64)
  nkey=np.round(N*nk).astype(np.int64) # 法線鍵太細會令cell被迫放大摧毀植物形狀，植物用nk=0
  dom=J[np.arange(len(P)),np.argmax(W,axis=1)] if skinned else np.zeros(len(P),dtype=np.int64)
  keys={}
  remap=np.empty(len(P),dtype=np.int64)
  for i in range(len(P)):
   k=(grid[i,0],grid[i,1],grid[i,2],ckey[i,0],ckey[i,1],ckey[i,2],nkey[i,0],nkey[i,1],nkey[i,2],int(dom[i]))
   v=keys.get(k)
   if v is None: v=len(keys);keys[k]=v
   remap[i]=v
  tri=remap[I].reshape(-1,3)
  ok=(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2])
  tri=tri[ok]
  # 去重複面
  srt=np.sort(tri,axis=1); _,ui=np.unique(srt,axis=0,return_index=True); tri=tri[np.sort(ui)]
  if best is None or abs(len(tri)-target)<abs(best[0]-target): best=(len(tri),cell,remap,tri)
  if len(tri)>target: lo=cell
  else: hi=cell
  if abs(len(tri)-target)<=target*0.03: break
 _,cell,remap,tri=best
 nv=int(remap.max())+1
 cnt=np.bincount(remap,minlength=nv).astype(np.float64)
 def avg(A): 
  out=np.zeros((nv,A.shape[1]));np.add.at(out,remap,A);return out/cnt[:,None]
 p2,n2,c2=avg(P),avg(N),avg(C)
 n2/=np.maximum(np.linalg.norm(n2,axis=1,keepdims=True),1e-9)
 j2=np.zeros((nv,4),dtype=np.int64);w2=np.zeros((nv,4))
 if skinned:
  # 權重按關節累加後取top4重歸一
  accw={}
  for i in range(len(P)):
   d=accw.setdefault(int(remap[i]),{})
   for k in range(4):
    if W[i,k]>0: d[int(J[i,k])]=d.get(int(J[i,k]),0)+W[i,k]
  for v,d in accw.items():
   top=sorted(d.items(),key=lambda x:-x[1])[:4];s=sum(x[1] for x in top) or 1
   for k,(jj,ww) in enumerate(top): j2[v,k]=jj;w2[v,k]=ww/s
 # 去未用頂點
 used=np.unique(tri); mp=-np.ones(nv,dtype=np.int64);mp[used]=np.arange(len(used))
 return p2[used],n2[used],c2[used],j2[used],w2[used],mp[tri].reshape(-1),cell
class Builder:
 def __init__(self): self.bin=bytearray();self.views=[];self.accs=[]
 def add(self,arr,typ,comp,normalized=False,minmax=False):
  raw=arr.tobytes()
  while len(self.bin)%4: self.bin.append(0)
  off=len(self.bin);self.bin+=raw
  self.views.append({'buffer':0,'byteOffset':off,'byteLength':len(raw)})
  a={'bufferView':len(self.views)-1,'componentType':comp,'count':int(arr.shape[0]),'type':typ}
  if normalized:a['normalized']=True
  if minmax:a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
  self.accs.append(a);return len(self.accs)-1
 def raw_acc(self,j,binb,i):
  arr,a=acc(j,binb,i)
  return self.add(arr,a['type'],a['componentType'],a.get('normalized',False))
def box_uv(p,n):
 # box投影UV：按法線主軸揀投影面，世界單位*0.35（同對比圖C版），手繪貼圖平鋪
 an=np.abs(n); uv=np.empty((len(p),2))
 mx=np.argmax(an,axis=1)
 uv[mx==0]=p[mx==0][:,[2,1]]; uv[mx==1]=p[mx==1][:,[0,2]]; uv[mx==2]=p[mx==2][:,[0,1]]
 return (uv*0.35).astype(np.float32)
def build(name,src,dst):
 j,binb=load(src); P,N,C,J,W,I,skinned=merged(j,binb)
 orig=len(I)//3
 if orig<=TARGETS[name]*1.02:  # 源頭已達預算：唔decimate，只合併/烘色/剝擴展
  p,n,c,jj,ww,idx,cell=P,N,C,J,W,I,0.0
 else:  # 輕微保底：壓到預算，壓幅print出嚟講明
  p,n,c,jj,ww,idx,cell=decimate(P,N,C,J,W,I,TARGETS[name],skinned,nk=0 if name in ('pine_tree','shrub','crop_wheat','crop_pumpkin') else 0.6)
 b=Builder()
 attrs={'POSITION':b.add(p.astype(np.float32),'VEC3',5126,minmax=True),
        'NORMAL':b.add(np.round(np.clip(n,-1,1)*127).astype(np.int8),'VEC3',5120,True),
        'COLOR_0':b.add(np.round(np.clip(c,0,1)*255).astype(np.uint8),'VEC3',5121,True),
        'TEXCOORD_0':b.add(box_uv(p,n),'VEC2',5126)}
 if skinned:
  attrs['JOINTS_0']=b.add(jj.astype(np.uint8),'VEC4',5121)
  attrs['WEIGHTS_0']=b.add(np.round(ww*255).astype(np.uint8),'VEC4',5121,True)
 itype=np.uint16 if len(p)<65536 else np.uint32
 iacc=b.add(idx.astype(itype),'SCALAR',5123 if itype==np.uint16 else 5125)
 out={'asset':{'version':'2.0','generator':'aeno bob83 simplify'},'scene':0,
      'materials':[{'name':'bob83_vertex','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':1}}],
      'meshes':[{'name':name,'primitives':[{'attributes':attrs,'indices':iacc,'material':0}]}]}
 nodes=[];scene_nodes=[]
 if skinned:
  # 保留骨骼節點樹，剝mesh/light/camera節點，索引重映射
  keep=[i for i,nd in enumerate(j['nodes']) if 'mesh' not in nd and 'camera' not in nd and 'extensions' not in nd]
  remap={old:new+1 for new,old in enumerate(keep)}  # node0=mesh
  nodes.append({'name':name,'mesh':0,'skin':0});scene_nodes.append(0)
  for old in keep:
   nd={k:v for k,v in j['nodes'][old].items() if k!='children'}
   if 'children' in j['nodes'][old]:
    ch=[remap[x] for x in j['nodes'][old]['children'] if x in remap]
    if ch:nd['children']=ch
   nodes.append(nd)
  # 骨骼根（原scene入面嘅skeleton節點）
  for s in j['scenes'][0]['nodes']:
   if s in remap:scene_nodes.append(remap[s])
  skin=j['skins'][0]
  out['skins']=[{'skeleton':remap[skin['skeleton']],'joints':[remap[x] for x in skin['joints']],
                 'inverseBindMatrices':b.raw_acc(j,binb,skin['inverseBindMatrices'])}]
  anims=[]
  for a in j.get('animations',[]):
   samplers=[{'input':b.raw_acc(j,binb,s['input']),'output':b.raw_acc(j,binb,s['output']),
              **({'interpolation':s['interpolation']} if 'interpolation' in s else {})} for s in a['samplers']]
   channels=[{'sampler':ch['sampler'],'target':{'node':remap[ch['target']['node']],'path':ch['target']['path']}}
             for ch in a['channels'] if ch['target']['node'] in remap]
   anims.append({'name':a.get('name','clip'),'samplers':samplers,'channels':channels})
  out['animations']=anims
 else:
  nodes.append({'name':name,'mesh':0});scene_nodes=[0]
 out['nodes']=nodes;out['scenes']=[{'nodes':scene_nodes}]
 out['bufferViews']=b.views;out['accessors']=b.accs;out['buffers']=[{'byteLength':len(b.bin)}]
 js=json.dumps(out,separators=(',',':')).encode()
 while len(js)%4:js+=b' '
 binb2=bytes(b.bin)
 while len(binb2)%4:binb2+=b'\0'
 total=12+8+len(js)+8+len(binb2)
 with open(dst,'wb') as f:
  f.write(struct.pack('<III',0x46546C67,2,total))
  f.write(struct.pack('<II',len(js),0x4E4F534A));f.write(js)
  f.write(struct.pack('<II',len(binb2),0x004E4942));f.write(binb2)
 print(f"{name}: src {orig} -> {len(idx)//3} tris (decimate保底壓幅 {100*(1-len(idx)//3/orig):.0f}%), verts {len(p)}, {os.path.getsize(dst)//1024} KiB, cell {cell:.3f}, skinned={skinned}, clips={[a.get('name') for a in out.get('animations',[])]}")
 return orig,len(idx)//3,os.path.getsize(dst)
if __name__=='__main__':
 srcdir,dstdir=sys.argv[1],sys.argv[2];os.makedirs(dstdir,exist_ok=True)
 tot=0
 for name in TARGETS:
  _,_,sz=build(name,os.path.join(srcdir,name+'.glb'),os.path.join(dstdir,name+'.glb'));tot+=sz
 print('TOTAL KiB',tot//1024)
