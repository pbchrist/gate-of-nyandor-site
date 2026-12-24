"""Builds cat-base.glb: the shorthair everyone in the Templu is made from.
Source rig: leba-hero.glb (Sphynx Cat by animalanimator.com, CC BY 4.0). Keeps skeleton and clips; resculpts, adds fur data and a fitted robe."""
import sys;sys.path.insert(0,'/tmp/cat')
from glb import *
import io
from PIL import Image
from scipy import sparse
SRC='/home/user/gate-of-nyandor-site/preview/templu-3d-cats/assets/models/characters/leba-hero.glb'
OUT=sys.argv[1]
g=G(SRC);j=g.j;sk=j['skins'][0]
names=[j['nodes'][x]['name'] for x in sk['joints']]
ibm=g.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
bpos=np.array([np.linalg.inv(m)[:3,3] for m in ibm]);B={n:bpos[i] for i,n in enumerate(names)}
def grp(*pre): return np.array([any(n.startswith(p) for p in pre) for n in names])
def mesh(i):
    p=j['meshes'][i]['primitives'][0];a=p['attributes']
    return dict(P=g.acc(a['POSITION']).astype('f8'),N=g.acc(a['NORMAL']).astype('f8'),UV=g.acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else None,J=g.acc(a['JOINTS_0']).astype(int),W=g.acc(a['WEIGHTS_0']).astype('f8'),I=g.acc(p['indices']).astype(int).reshape(-1,3))
body=mesh(2)
# --- weld by position + skin
key=np.round(body['P'],5);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1)
P=body['P'][first].copy();J=body['J'][first];W=body['W'][first];F=inv[body['I']]
F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
n=len(P);print('welded',n,'faces',len(F))
def wof(mask): return (W*mask[J]).sum(1)
def nrm(P,F):
    fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N=np.zeros_like(P)
    for k in range(3): np.add.at(N,F[:,k],fn)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def adj(n,F):
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]])
    A=sparse.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr();A.data[:]=1
    d=np.asarray(A.sum(1)).ravel();return sparse.diags(1/np.maximum(d,1))@A
A=adj(n,F)
def smooth(P,w,it,lam=.55,mu=-.57):
    for _ in range(it):
        P=P+(A@P-P)*(lam*w)[:,None];P=P+(A@P-P)*(mu*w)[:,None]
    return P
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
alb=np.asarray(Image.open(io.BytesIO(g.img(4))).convert('RGB')).astype(float)/255
uv=body['UV'][first];h,w,_=alb.shape
col=alb[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]
eL,eR=B['eye.L_8'],B['eye.R_11']
ear=wof(grp('ear_'));head=wof(grp('head','jaw','ear','eye','tongue'));tail=wof(grp('tail'));claw=wof(np.array(['claw' in x for x in names]))
digit=wof(np.array(['digit' in x for x in names]));foot=wof(grp('hand','foot','jnt_wrist','jnt_hock'))
P0=P.copy()
eyeC=[np.array([.028,.563,.432]),np.array([-.032,.563,.432])]
dE=np.minimum(*[np.linalg.norm(P-c,axis=1) for c in eyeC])
nose=ss(.030,.012,np.linalg.norm((P-np.array([-.002,.521,.492]))*[1,1,.8],axis=1))
mouthd=np.linalg.norm((P-np.array([-.002,.492,.470])),axis=1)
pink=np.clip((col[:,0]-np.maximum(col[:,1],col[:,2]))*6,0,1)
print('pink ear',(pink*(ear>.3)>.3).sum(),'nose',(pink*(ear<.1)>.3).sum())
# --- smooth away the wrinkles
ws=np.ones(n);ws*=1-.95*ss(.030,.017,dE);ws*=1-.9*ss(.045,.02,mouthd);ws*=1-.9*nose;ws*=1-1.0*ss(.1,.4,ear);ws*=1-.7*np.clip(digit,0,1)
P=smooth(P,ws,60)
hs=head*(1-ss(.2,.6,ear))*ws
P=smooth(P,hs*(1-ss(.045,.03,dE))*.9,30)
N=nrm(P,F)
for _ in range(4): N=A@N;N/=np.linalg.norm(N,axis=1,keepdims=True)
# --- fluff: how thick the coat sits, in metres
z=P[:,2];y=P[:,1]
torso=np.clip(1-head-tail-wof(grp('forearm','hand','f_dig','shin','foot','h_dig','jnt_wrist','jnt_hock')),0,1)
low=np.clip(wof(grp('forearm','shin','jnt_elbow','jnt_knee')),0,1)
chest=torso*ss(.16,.28,z)*ss(.45,.30,y)*ss(.1,.0,np.abs(P[:,0]))
cheek=head*np.exp(-(((np.abs(P[:,0]+.002)-.052)/.022)**2+((y-.522)/.03)**2+((z-.405)/.035)**2))
neck=np.clip(wof(grp('neck')),0,1)
infl=.0045*torso+.004*low+.010*neck+.009*chest+.012*cheek+.003*head+.0075*tail
infl*=(1-ss(.05,.028,dE))*(1-nose)*(1-ss(.2,.5,ear))*(1-ss(.035,.02,mouthd))
P=P+N*infl[:,None]
# muzzle a touch fuller, jaw softer
mz=np.exp(-(((np.abs(P[:,0]+.002)-.018)/.014)**2+((y-.508)/.014)**2+((z-.474)/.018)**2));P=P+N*(mz*.0035)[:,None]
# --- ears: smaller, set a little lower and wider-based
for s,b in (('L','ear_01.L_7'),('R','ear_01.R_10')):
    m=wof(np.array([n_.startswith('ear') and f'.{s}_' in n_ for n_ in names]));c=B[b]
    t=ss(.0,.8,m)*np.clip((y-.585)/.02,0,1);S=np.array([.84,.88,.86])
    P=P*(1-t[:,None])+(c+(P-c)*S+np.array([0,-.004,0]))*t[:,None]
# --- claws sheathed
for i,nm in enumerate(names):
    if 'claw' in nm:
        m=(W*(J==i)).sum(1);t=ss(.3,.7,m)
        base=bpos[i];P=P*(1-(t*.72)[:,None])+(base+np.array([0,.001,0]))*(t*.72)[:,None]
P=smooth(P,ss(.2,.6,digit)*.8,12)
# paws rounder
P=P+nrm(P,F)*(.0035*ss(.3,.9,digit)*(1-ss(.3,.7,claw)))[:,None]
P[:,1]=np.maximum(P[:,1],0.001)
P=smooth(P,(1-ss(.045,.03,dE))*(1-nose)*(1-ss(.1,.35,ear))*(1-ss(.04,.025,mouthd)),4)
N=nrm(P,F)
for _ in range(2): N=A@N;N/=np.linalg.norm(N,axis=1,keepdims=True)
# --- fur length (m), comb direction, masks
earIn=ss(.3,.6,ear)*pink
fur=.0105*torso+.0065*low+.0145*neck+.014*chest+.013*cheek+.0055*head+.012*tail+.0045*np.clip(foot+digit,0,1)
fur*=(1-.96*ss(.034,.019,dE))*(1-nose)*(1-.75*ss(.2,.6,ear))*(1-.9*ss(.032,.016,mouthd))*(1-.9*earIn)
fur=np.clip(A@fur,0,.018)
flow=np.zeros_like(P);flow[:,2]=-1
legm=np.clip(low+foot+digit,0,1);flow=flow*(1-legm[:,None])+np.array([0,-1,-.2])*legm[:,None]
flow+=np.array([0,-.55,0])*np.clip(chest+neck*.6+torso*.35,0,1)[:,None]
hd=P-np.array([-.002,.525,.49]);hd/=np.linalg.norm(hd,axis=1,keepdims=True)+1e-9;flow=flow*(1-head[:,None])+hd*head[:,None]
flow-=N*(flow*N).sum(1,keepdims=True);flow/=np.linalg.norm(flow,axis=1,keepdims=True)+1e-9
# ---------------------------------------------------------------- robe
rob=wof(grp('hips','spine','chest','scapula','jnt_shoulder','upperarm','jnt_elbow','neck_01','jnt_hip','thigh','tail_01'))
elbow=wof(grp('forearm','hand','f_dig','jnt_wrist'))<.45
kneeOK=wof(grp('shin','foot','h_dig','jnt_hock'))<.40
hang=(np.abs(P[:,0]+.002)<.0)  # none
inR=(rob>.55)&elbow&kneeOK&(z>-.185)&(z<.30-.10*ss(.44,.36,y)*ss(.07,.03,np.abs(P[:,0]+.002)))&(head<.14)&(tail<.55)
fk=inR[F].all(1);Fr=F[fk]
# largest component
from scipy.sparse.csgraph import connected_components
Ar=sparse.coo_matrix((np.ones(len(Fr)*3),(Fr.ravel(),Fr[:,[1,2,0]].ravel())),shape=(n,n));_,lab=connected_components(Ar,directed=False)
big=np.bincount(lab[Fr[:,0]]).argmax();Fr=Fr[lab[Fr[:,0]]==big]
# trim ragged boundary: drop faces with 2 boundary edges a few times
def bedges(F):
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);s=np.sort(e,1);u,iv,c=np.unique(s,axis=0,return_inverse=True,return_counts=True);iv=iv.reshape(-1);b=c[iv]==1
    return e,b
for _ in range(6):
    e,b=bedges(Fr);m=len(Fr);cnt=b[:m].astype(int)+b[m:2*m]+b[2*m:]
    if not (cnt>=2).any(): break
    Fr=Fr[cnt<2]
used=np.unique(Fr);mp=-np.ones(n,int);mp[used]=np.arange(len(used));Fr=mp[Fr]
RP=P[used]+N[used]*.016;RP0=RP.copy();RNb=N[used];RJ=J[used];RW=W[used];nr=len(used)
Ar_=adj(nr,Fr);e,b=bedges(Fr);be=e[b];isB=np.zeros(nr,bool);isB[be.ravel()]=True
# smooth cloth, let boundary smooth along itself
Ab=sparse.coo_matrix((np.ones(len(be)*2),(np.r_[be[:,0],be[:,1]],np.r_[be[:,1],be[:,0]])),shape=(nr,nr)).tocsr();Ab=sparse.diags(1/np.maximum(np.asarray(Ab.sum(1)).ravel(),1))@Ab
for _ in range(26):
    Q=Ar_@RP;RP=np.where(isB[:,None],RP,RP+(Q-RP)*.5);Q=Ab@RP;RP=np.where(isB[:,None],RP+(Q-RP)*.5,RP)
RN=nrm(RP,Fr)
RP+=RN*.0055*(~isB)[:,None]   # regain thickness lost in smoothing
gap=((RP-P[used])*RNb).sum(1);need=np.maximum(0,.0125-gap)
for _ in range(3): need=np.maximum(need,Ar_@need)
RP+=RNb*need[:,None]
# belly bags a little
RP[:,1]-=.012*ss(.36,.30,RP[:,1])*ss(.075,.03,np.abs(RP[:,0]))*ss(-.14,-.05,RP[:,2])*ss(.24,.15,RP[:,2])
# loops
nx={a:c for a,c in be};loops=[];seen=set()
for s0 in list(nx):
    if s0 in seen: continue
    L=[s0];seen.add(s0);c=nx[s0]
    while c!=s0 and c not in seen and c in nx: L.append(c);seen.add(c);c=nx[c]
    if len(L)>12: loops.append(L)
print('robe verts',nr,'loops',[(len(L),RP[L].mean(0).round(3)) for L in loops])
VP=[RP];VJ=[RJ];VW=[RW];FF=[Fr];hem=[np.zeros(nr)];off=nr
for L in loops:
    L=np.array(L);c=RP[L].mean(0);kind='neck' if c[2]>.2 and c[1]>.4 else ('rump' if c[2]<-.12 and c[1]>.33 else 'leg')
    Lp=RP[L];rad=Lp-c;rn=RN[L]
    if kind=='neck': dirs=[(np.array([0,.020,.010]),.004),(np.array([0,.036,.013]),.013),(np.array([0,.028,.006]),.024),(np.array([0,.006,-.006]),.030)]
    elif kind=='rump': dirs=[(np.array([0,-.012,-.010]),.004),(np.array([0,-.030,-.018]),.008),(np.array([0,-.052,-.022]),.012)]
    else: dirs=[(np.array([0,-.014,0]),.004),(np.array([0,-.032,0]),.009),(np.array([0,-.052,-.002]),.014)]
    r=rad.copy()
    if kind=='neck': r[:,2]*=.4
    else: r[:,1]*=.15
    r/=np.linalg.norm(r,axis=1,keepdims=True)+1e-9
    prev=L;k=len(L);ang=np.arange(k)/k*2*np.pi
    for q,(d,o) in enumerate(dirs):
        fold=np.sin(ang*(7 if kind!='neck' else 5)+q*.2)*.0035*(q+1)/len(dirs)*(kind!='neck')
        V=Lp+d+r*(o+fold)[:,None];VP.append(V);VJ.append(RJ[L]);VW.append(RW[L])
        hem.append(np.full(k,(q+1)/len(dirs)));cur=np.arange(off,off+k);off+=k
        for i in range(k):
            a,b_=prev[i],prev[(i+1)%k];c_,d_=cur[i],cur[(i+1)%k];FF.append(np.array([[b_,a,c_],[b_,c_,d_]]))
        prev=cur
RP=np.concatenate(VP);RJ=np.concatenate(VJ);RW=np.concatenate(VW);Fr=np.concatenate(FF);hem=np.concatenate(hem)
RN=nrm(RP,Fr)
robemask=np.zeros(n);robemask[used]=1
for _ in range(2): robemask=np.minimum(robemask,A@robemask)
print('robe',len(RP),len(Fr))
# ---------------------------------------------------------------- write
out={'asset':{'version':'2.0','generator':'templu cat build','copyright':'Rig and motion: Sphynx Cat by animalanimator.com, CC BY 4.0. Resculpt, coat and robe: The Gate of Nyandor.'},'buffers':[{}],'bufferViews':[],'accessors':[],'meshes':[],'materials':[{'name':m} for m in ('coat','robe','eye','cornea','teeth','tongue','mouth','whisker')],'nodes':j['nodes'],'scenes':j['scenes'],'scene':0,'skins':j['skins'],'animations':[]}
blob=bytearray()
def add(arr,ty,ct=None,norm=False,mm=False,target=None):
    arr=np.ascontiguousarray(arr);
    while len(blob)%4: blob.append(0)
    o=len(blob);blob.extend(arr.tobytes());v={'buffer':0,'byteOffset':o,'byteLength':arr.nbytes}
    out['bufferViews'].append(v);a={'bufferView':len(out['bufferViews'])-1,'componentType':ct,'count':len(arr),'type':ty}
    if norm:a['normalized']=True
    if mm: a['min']=np.atleast_1d(arr.min(0)).tolist();a['max']=np.atleast_1d(arr.max(0)).tolist()
    out['accessors'].append(a);return len(out['accessors'])-1
def u8n(a): return np.clip(np.round(a*255),0,255).astype('u1')
def skinw(J,W):
    q=np.floor(W/W.sum(1,keepdims=True)*255+.5).astype(int);q[np.arange(len(q)),q.argmax(1)]+=255-q.sum(1);return J.astype('u1'),q.astype('u1')
def s8n(a): 
    r=np.zeros((len(a),4),'i1');r[:,:3]=np.clip(np.round(a*127),-127,127);return r
def put(name,P,N,J,W,F,mat,extra={}):
    j8,w8=skinw(J,W);at={'POSITION':add(P.astype('f4'),'VEC3',5126,mm=True),'JOINTS_0':add(j8,'VEC4',5121),'WEIGHTS_0':add(w8,'VEC4',5121,True)}
    nn=s8n(N);v=add(nn,'VEC3',5120,True);out['bufferViews'][-1]['byteStride']=4;at['NORMAL']=v
    for k,(a,t) in extra.items(): at[k]=add(a,t,{'u1':5121,'i1':5120,'f4':5126}[a.dtype.str[1:]],a.dtype.str[1:]!='f4')
    out['meshes'].append({'name':name,'primitives':[{'attributes':at,'indices':add(F.astype('u2').ravel(),'SCALAR',5123),'material':mat}]})
    return len(out['meshes'])-1
# drop hidden back faces? keep. mask: r fur/18mm, g nose+lip pink, b inner ear, a under-robe
lip=ss(.022,.008,mouthd)*pink*(ear<.1);nosep=np.clip(ss(.017,.010,np.linalg.norm(P-np.array([-.002,.521,.492]),axis=1))+pink*(ear<.1),0,1)
mask=np.stack([u8n(fur/.018),u8n(nosep),u8n(earIn),u8n(robemask)],1)
cm=np.zeros((n,4),'i1');cm[:,:3]=np.round(flow*127)
for nd in out['nodes']:
    nd.pop('mesh',None)
def node(name,mi):
    out['nodes'].append({'name':name,'mesh':mi,'skin':0});out['nodes'][root]['children'].append(len(out['nodes'])-1)
old=[i for i,nd in enumerate(out['nodes']) if 'skin' in nd]
root=[i for i,nd in enumerate(out['nodes']) if nd.get('name')=='GLTF_SceneRootNode'][0]
for nd in out['nodes']: 
    if 'children' in nd: nd['children']=[c for c in nd['children'] if c not in old]
out['scenes'][0]['nodes']=[c for c in out['scenes'][0]['nodes'] if c not in old]
for i in old: out['nodes'][i]={'name':f'unused_{i}'}
sceneNodes=out['scenes'][0]['nodes']
def node(name,mi): out['nodes'].append({'name':name,'mesh':mi,'skin':0});sceneNodes.append(len(out['nodes'])-1)
node('Body',put('Body',P,N,J,W,F,0,{'_FURMASK':(mask,'VEC4'),'_COMB':(cm,'VEC4')}))
hm=np.zeros((len(RP),4),'u1');hm[:,0]=u8n(hem);
node('Robe',put('Robe',RP,RN,RJ,RW,Fr,1,{'_HEM':(hm,'VEC4')}))
for i,nm,mt in ((3,'Eyes',2),(4,'Cornea',3),(5,'Teeth',4),(6,'Tongue',5),(7,'Mouth',6)):
    m=mesh(i);node(nm,put(nm,m['P'],m['N'],m['J'],m['W'],m['I'],mt))
    if nm=='Eyes':
        for s in (1,-1):
            q=m['P'][m['P'][:,0]*s>0];print('eye',s,q.mean(0).round(4),((q.max(0)-q.min(0))/2).round(4))
m=mesh(8);wp=m['P'];node('Whiskers',put('Whiskers',wp,m['N'],m['J'],m['W'],m['I'],7))
# animations: keep rotation as i16n, drop constant channels, resample nothing
remap={}
for an in j['animations']:
    if an['name'] in ('Cat_Swim','Cat_Bite_Attack'): continue
    ns=[];nc=[];ic={}
    for c in an['channels']:
        s=an['samplers'][c['sampler']];path=c['target']['path'];v=g.acc(s['output']);v=v.astype('f8')
        if path=='scale' and np.abs(v-1).max()<1e-3: continue
        nd=j['nodes'][c['target']['node']]
        const=np.abs(v-v[0]).max()<2e-4
        if path=='translation' and const and np.abs(v[0]-np.array(nd.get('translation',[0,0,0]))).max()<2e-4: continue
        if s['input'] not in ic:
            t=g.acc(s['input']).astype('f4').ravel();ic[s['input']]=(add(t,'SCALAR',5126,mm=True),t)
            ic[('c',s['input'])]=None
        ti=ic[s['input']][0]
        if const:
            if ('k1',s['input']) not in ic: ic[('k1',s['input'])]=add(ic[s['input']][1][:1],'SCALAR',5126,mm=True)
            ti=ic[('k1',s['input'])];v=v[:1]
        if path=='rotation': o=add(np.round(np.clip(v,-1,1)*32767).astype('i2'),'VEC4',5122,True)
        else: o=add(v.astype('f4'),'VEC3',5126)
        ns.append({'input':ti,'output':o,'interpolation':s.get('interpolation','LINEAR')});nc.append({'sampler':len(ns)-1,'target':c['target']})
    out['animations'].append({'name':an['name'],'samplers':ns,'channels':nc});print(an['name'],len(nc),s.get('interpolation'))
out['skins'][0]['inverseBindMatrices']=add(ibm.transpose(0,2,1).reshape(-1,16).astype('f4'),'MAT4',5126)
out['buffers'][0]['byteLength']=len(blob)
js=json.dumps(out,separators=(',',':')).encode();js+=b' '*(-len(js)%4);blob+=b'\0'*(-len(blob)%4)
open(OUT,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(blob))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(blob),0x4E4942)+blob)
print(len(blob)+len(js))
