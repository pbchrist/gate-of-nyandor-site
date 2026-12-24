"""Standing robed cat: Meshy rig + walk, mirrored so the sash crosses the right shoulder, with a tail of its own. usage: biped.py <rigged.glb> <walk.glb> <out.glb> <texdir>"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import *;import io
from PIL import Image
from scipy import sparse
RIG,WALK,OUT,TEX=sys.argv[1:5]
g=G(RIG);j=g.j;sk=j['skins'][0];nm=[j['nodes'][x]['name'] for x in sk['joints']];ibm=g.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
p=j['meshes'][0]['primitives'][0];a=p['attributes'];P=g.acc(a['POSITION']).astype('f8');UV=g.acc(a['TEXCOORD_0']).astype('f4');J=g.acc(a['JOINTS_0']).astype(int);W=g.acc(a['WEIGHTS_0']).astype('f8')
if W.max()>2: W/=255
F=g.acc(p['indices']).astype(int).reshape(-1,3);nb=len(nm);ix={n:i for i,n in enumerate(nm)}
mat=j['materials'][0]
def img(t): return Image.open(io.BytesIO(g.img(j['textures'][t['index']]['source']))).convert('RGB')
ci=img(mat['pbrMetallicRoughness']['baseColorTexture']);alb=np.asarray(ci).astype(float)/255;h,w,_=alb.shape;col=alb[np.clip((UV[:,1]*h).astype(int),0,h-1),np.clip((UV[:,0]*w).astype(int),0,w-1)]
sw=np.array([ix.get(n.replace('Left','#').replace('Right','Left').replace('#','Right'),i) for i,n in enumerate(nm)])
P[:,0]*=-1;P[:,0]-=.006;J=sw[J];F=F[:,::-1]
_,f,inv=np.unique(P.round(5),axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);V=P[f];Fw=inv[F];n=len(V)
WM=np.zeros((n,nb+2));np.add.at(WM,(np.repeat(np.arange(n),4),J[f].ravel()),W[f].ravel())
e=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]]);A=sparse.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr();A.data[:]=1;A=sparse.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
c=col[f];cl=np.clip((np.minimum(c[:,2]-c[:,1],c[:,0]*1.6-c[:,1])-.02)/.06,0,1)*(c[:,2]>c[:,0]*.85)
for _ in range(4): cl=np.maximum(cl*.5,A@cl)
cl=np.clip(cl*1.4,0,1);cl[(V[:,1]>.93)&(V[:,2]>.06)&(np.abs(V[:,0])<.07)&(cl<.8)]*=.3
tail=(cl<.35)&(V[:,2]<-.03)&(V[:,1]<.5)&(V[:,1]>.07)
bq=np.array([np.linalg.inv(m)[:3,3] for m in ibm])*[-1,1,1]-[.006,0,0]
def dseg(a,b): d=b-a;t=np.clip(((V-a)@d)/(d@d),0,1);return np.linalg.norm(V-a-t[:,None]*d,axis=1)
leg=np.minimum.reduce([dseg(bq[ix[s+x]],bq[ix[s+y]]) for s in ('Left','Right') for x,y in (('UpLeg','Leg'),('Leg','Foot'),('Foot','ToeBase'))])
tail&=(leg>.055)&(V[:,0]>0)
tp=V[tail];print('tail',tail.sum(),tp.min(0).round(3) if len(tp) else '',tp.max(0).round(3) if len(tp) else '')
# robe skirt: mostly hips and thighs, so knees do not punch through
for s in ('Left','Right'):
    lo=[ix[s+x] for x in ('Leg','Foot','ToeBase')];k=cl>.5
    mv=WM[np.ix_(k,lo)].sum(1);WM[np.ix_(k,lo)]*=.35;WM[k,ix[s+'UpLeg']]+=mv*.35;WM[k,ix['Hips']]+=mv*.30
for it in range(30): q=(cl*.6*(V[:,1]<.62))[:,None];WM=WM*(1-q)+(A@WM)*q
WM[tail]=0;t=np.clip((.30-V[:,1])/.12,0,1);WM[tail,nb]=1-t[tail];WM[tail,nb+1]=t[tail]
for s_ in ('Leg','Foot','ToeBase','UpLeg'):
    L_,R_=ix['Left'+s_],ix['Right'+s_];k=(cl<.5)&(V[:,1]<.4)&~tail;q1=k&(V[:,0]<0);q2=k&(V[:,0]>=0)
    WM[q1,R_]+=WM[q1,L_];WM[q1,L_]=0;WM[q2,L_]+=WM[q2,R_];WM[q2,R_]=0
top=(V[:,1]>1.0);WM[top]=0;WM[top,ix['Head']]=1
tv=tail[Fw].sum(1);cut=(tv>0)&(tv<3)&(V[Fw][:,:,1].min(1)<.36);F=F[~cut];Fw=Fw[~cut];print('cut',cut.sum())
o=np.argsort(-WM,1)[:,:4];w4=np.take_along_axis(WM,o,1);w4/=w4.sum(1,keepdims=True);JJ=o[inv];WW=w4[inv]
def nrm(P,F):
    fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N=np.zeros_like(P)
    for k in range(3): np.add.at(N,F[:,k],fn)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
N=nrm(V,Fw)[inv]
# skeleton rewritten as clean translated bones (bind = identity rotation) so code can pose it
bp=np.array([np.linalg.inv(m)[:3,3] for m in ibm]);bp[:,0]=(bp[:,0]-(bp[sw][:,0]))/2  # symmetric
bp[:,1]=(bp[:,1]+bp[sw][:,1])/2;bp[:,2]=(bp[:,2]+bp[sw][:,2])/2
tx=tp[:,0].mean() if len(tp) else 0
bp=np.concatenate([bp,[[0.0,.46,-.01],[tx*.6,.28,-.085]]]);nn=nm+['Tail1','Tail2']
par={c:i for i,nd in enumerate(j['nodes']) for c in nd.get('children',[])};jn={x:i for i,x in enumerate(sk['joints'])}
pa=[jn.get(par.get(x),-1) for x in sk['joints']]+[ix['Hips'],nb]
nodes=[{'name':nn[i],'translation':(bp[i]-(bp[pa[i]] if pa[i]>=0 else 0)).tolist(),'children':[k for k in range(nb+2) if pa[k]==i]} for i in range(nb+2)]
for nd in nodes:
    if not nd['children']: nd.pop('children')
rt=[i for i in range(nb+2) if pa[i]<0];nodes.append({'name':'Cat','mesh':0,'skin':0});nodes.append({'name':'Rig','children':rt+[nb+2]})
IB=np.tile(np.eye(4),(nb+2,1,1));IB[:,:3,3]=-bp
out={'asset':{'version':'2.0','generator':'templu biped','copyright':'Made with Meshy for The Gate of Nyandor'},'buffers':[{}],'bufferViews':[],'accessors':[],'meshes':[],'materials':[{'name':'coat'}],'nodes':nodes,'scenes':[{'nodes':[nb+3]}],'scene':0,'skins':[{'joints':list(range(nb+2))}],'animations':[]};blob=bytearray()
def add(arr,ty,ct,norm=False,mm=False):
    arr=np.ascontiguousarray(arr)
    while len(blob)%4: blob.append(0)
    o=len(blob);blob.extend(arr.tobytes());out['bufferViews'].append({'buffer':0,'byteOffset':o,'byteLength':arr.nbytes});a={'bufferView':len(out['bufferViews'])-1,'componentType':ct,'count':len(arr),'type':ty}
    if norm:a['normalized']=True
    if mm:a['min']=np.atleast_1d(arr.min(0)).tolist();a['max']=np.atleast_1d(arr.max(0)).tolist()
    out['accessors'].append(a);return len(out['accessors'])-1
q=np.floor(WW*255+.5).astype(int);q[np.arange(len(q)),q.argmax(1)]+=255-q.sum(1);n8=np.zeros((len(N),4),'i1');n8[:,:3]=np.round(N*127)
at=dict(POSITION=add(P.astype('f4'),'VEC3',5126,mm=True),NORMAL=add(n8,'VEC3',5120,True),TEXCOORD_0=add(UV,'VEC2',5126),JOINTS_0=add(JJ.astype('u1'),'VEC4',5121),WEIGHTS_0=add(q.astype('u1'),'VEC4',5121,True));out['bufferViews'][1]['byteStride']=4
r8=np.zeros((len(P),4),'u1');r8[:,0]=np.round(cl[inv]*255);at['_CLOTH']=add(r8,'VEC4',5121,True)
out['meshes'].append({'name':'Cat','primitives':[{'attributes':at,'indices':add(F.astype('u2').ravel(),'SCALAR',5123),'material':0}]})
# walk clip, re-expressed for the clean bones: local' = Bparent * local * Bself^-1 with B = bind world rotation
gw=G(WALK);jw=gw.j;an=jw['animations'][0]
from scipy.spatial.transform import Rotation as R
bindR={n:np.linalg.inv(ibm[i])[:3,:3] for i,n in enumerate(nm)};bindR={k:R.from_matrix(v/np.linalg.norm(v,axis=0)) for k,v in bindR.items()}
idx={i:x.get('name') for i,x in enumerate(jw['nodes'])};
nodeR=lambda i:R.from_matrix((lambda m:m[:3,:3]/np.linalg.norm(m[:3,:3],axis=0))(trs(jw['nodes'][i])))
parw={c:i for i,nd in enumerate(jw['nodes']) for c in nd.get('children',[])}
def worldpre(i):
    r=R.identity()
    while i in parw: i=parw[i];r=nodeR(i)*r
    return r
S=[];C=[]
for c in an['channels']:
    s=an['samplers'][c['sampler']];i=c['target']['node'];n_=idx[i]
    if n_ not in ix or c['target']['path']!='rotation': continue
    t=gw.acc(s['input']).astype('f4').ravel();v=R.from_quat(gw.acc(s['output']).astype('f8'))
    pn=idx.get(parw.get(i));Bp=bindR[pn] if pn in bindR else worldpre(i)
    L=Bp*v*bindR[n_].inv()
    S.append({'input':add(t,'SCALAR',5126,mm=True),'output':add(L.as_quat().astype('f4'),'VEC4',5126)});C.append({'sampler':len(S)-1,'target':{'node':ix[n_],'path':'rotation'}})
out['animations'].append({'name':'Walk','samplers':S,'channels':C})
out['skins'][0]['inverseBindMatrices']=add(IB.transpose(0,2,1).reshape(-1,16).astype('f4'),'MAT4',5126)
out['buffers'][0]['byteLength']=len(blob);js=json.dumps(out,separators=(',',':')).encode();js+=b' '*(-len(js)%4);blob+=b'\0'*(-len(blob)%4)
open(OUT,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(blob))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(blob),0x4E4942)+blob);print(OUT,len(js)+len(blob),t[-1])
ci.save(f'{TEX}/stand-ginger.webp',quality=86)
if 'normalTexture' in mat: img(mat['normalTexture']).resize((1024,1024),Image.LANCZOS).save(f'{TEX}/b_stand-normal.webp',quality=88)
