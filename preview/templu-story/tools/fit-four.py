"""Fits a Meshy cat (D look) onto the Sphynx Cat rig (animalanimator.com, CC BY 4.0) so it uses real cat motion.
usage: quad.py <mesh.glb> <rig.glb> <bare|robe> <out.glb> <texdir>"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import *;import io
from PIL import Image
from scipy import sparse
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
MESH,RIG,KIND,OUT,TEX=sys.argv[1:6]
g=G(RIG);j=g.j;sk=j['skins'][0];names=[j['nodes'][x]['name'] for x in sk['joints']]
ibm=g.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);bpos=np.array([np.linalg.inv(m)[:3,3] for m in ibm])
B={n.rsplit('_',1)[0]:bpos[i] for i,n in enumerate(names)};cx=-.002
m=G(MESH);mp=m.j['meshes'][0]['primitives'][0];ma=mp['attributes'];P=m.acc(ma['POSITION']).astype('f8');UV=m.acc(ma['TEXCOORD_0']).astype('f4');F=m.acc(mp['indices']).astype(int).reshape(-1,3)
P[:,1]-=P[:,1].min();P*=.62/P[:,1].max();SC=1.12
def img(kind):
    M=m.j['materials'][0];t=M['pbrMetallicRoughness']['baseColorTexture'] if kind=='c' else M.get('normalTexture')
    return Image.open(io.BytesIO(m.img(m.j['textures'][t['index']]['source']))).convert('RGB') if t else None
alb=np.asarray(img('c')).astype(float)/255;h,w,_=alb.shape;col=alb[np.clip((UV[:,1]*h).astype(int),0,h-1),np.clip((UV[:,0]*w).astype(int),0,w-1)]
# landmarks (x,y,z) in mesh space -> joint in rig space
L={'bare':dict(tail=[(.35,-.135),(.29,-.17),(.235,-.2),(.18,-.235),(.145,-.275),(.12,-.31),(.095,-.35),(.075,-.39),(.065,-.42)],hips=(.37,-.05),s2=(.375,.03),s3=(.37,.1),ch=(.365,.18),n1=(.385,.235),n2=(.42,.265),hd=(.47,.295),
  sc=(.375,.2),sh=(.30,.29),el=(.215,.235),wr=(.06,.275),fd=(.025,.30),ft=(.018,.33),hp=(.30,-.075),kn=(.215,-.03),hk=(.12,-.108),ak=(.06,-.09),hd1=(.025,-.065),ht=(.018,-.03),head=(.043,.05),hx=[(.487,.418,0),(.515,.385,.033),(.56,.315,.055),(.60,.33,.075),(.45,.36,0),(.56,.27,0),(.50,.30,.085),(.44,.30,.04)]),
 'robe':dict(tail=[(.355,-.155),(.28,-.185),(.225,-.215),(.185,-.25),(.15,-.285),(.125,-.325),(.105,-.365),(.09,-.405),(.085,-.44)],hips=(.375,-.07),s2=(.38,.02),s3=(.375,.1),ch=(.37,.185),n1=(.395,.25),n2=(.435,.285),hd=(.48,.325),
  sc=(.38,.21),sh=(.30,.30),el=(.21,.24),wr=(.06,.275),fd=(.025,.305),ft=(.018,.335),hp=(.30,-.085),kn=(.215,-.04),hk=(.12,-.125),ak=(.06,-.10),hd1=(.025,-.07),ht=(.018,-.035),head=(.043,.02),hx=[(.485,.455,0),(.512,.42,.033),(.56,.345,.055),(.60,.36,.075),(.445,.39,0),(.56,.30,0),(.50,.33,.085),(.44,.33,.04)])}[KIND]
S=[];T=[]
def pt(s,t): S.append(s);T.append(t)
def frame(ps,pt_,x_s,x_t,r):
    ps=np.array(ps)*SC;pt_=np.array(pt_)
    for i in range(len(ps)):
        a,b=max(i-1,0),min(i+1,len(ps)-1)
        def nm(q): d=q[b]-q[a];d=d/np.linalg.norm(d);return np.array([-d[1],d[0]])
        ns,nt=nm(ps),nm(pt_);rr=r[i] if hasattr(r,'__len__') else r
        for ox,on in ((0,0),(1,0),(-1,0),(0,1),(0,-1)):
            pt([x_s*SC+ox*rr,*(ps[i]+ns*on*rr)],[x_t+ox*rr,*(pt_[i]+nt*on*rr)])
J=lambda n:(B[n][1],B[n][2])
frame(L['tail'][::-1],[J(f'tail_0{i}') for i in range(9,0,-1)],0,cx,.028)
frame([L['hips'],L['s2'],L['s3'],L['ch'],L['n1'],L['n2']],[J('hips'),J('spine_02'),J('spine_03'),J('chest'),J('neck_01'),J('neck_02')],0,cx,[.07,.075,.075,.08,.075,.07])
for s in (1,-1):
    o='LR'[s<0];X=lambda n:B[n+'.'+o][0]
    frame([L['sc'],L['sh'],L['el'],L['wr'],L['fd'],L['ft']],[J('scapula.'+o),J('upperarm.'+o),J('forearm.'+o),J('hand.'+o),(.033,.320),(.022,.352)],s*.05,X('hand')*.94,[.02,.03,.03,.022,.012,.008])
    frame([L['hp'],L['kn'],L['hk'],L['ak'],L['hd1'],L['ht']],[J('thigh.'+o),J('shin.'+o),J('foot.'+o),(.085,-.168),(.032,-.138),(.022,-.104)],s*.06,X('shin'),[.04,.035,.022,.02,.012,.008])
hc=np.array([0,L['hd'][0]*SC,L['hd'][1]*SC]);ht=np.array([cx,.500,.338])
for y,z,x in [(L['hd'][0],L['hd'][1],0)]+L['hx']:
    for s in ((1,-1) if x else (1,)):
        q=np.array([x*s,y,z])*SC;pt(q,ht+(q-hc))
S=np.array(S);T=np.array(T);_,ui=np.unique(S.round(4),axis=0,return_index=True)
Q=RBFInterpolator(S[ui],T[ui],kernel='linear',smoothing=1e-3)(P*SC)
Q[:,1]-=np.percentile(Q[Q[:,2]>.2][:,1],.2);Q[:,1]=np.maximum(Q[:,1],0)
Q[:,0]=cx-(Q[:,0]-cx) if KIND=='robe' else Q[:,0]
if KIND=='robe':F=F[:,::-1]   # mirrored so the sash sits on the right shoulder, as in the books
# weights from the original body
bp=j['meshes'][2]['primitives'][0]['attributes'];RP=g.acc(bp['POSITION']).astype('f8');RJ=g.acc(bp['JOINTS_0']).astype(int);RW=g.acc(bp['WEIGHTS_0']).astype('f8');nb=len(names)
to=np.arange(nb);ix={n.rsplit('_',1)[0]:i for i,n in enumerate(names)}
for n,i in ix.items():
    if n.startswith(('jaw','tongue','eye')):to[i]=ix['head']
    if 'claw' in n:to[i]=ix.get(n.replace('claw','02'),ix.get(n.replace('claw','01')))
    if n.startswith('jnt_'):
        k=dict(jnt_wrist='hand',jnt_elbow='forearm',jnt_shoulder='upperarm',jnt_hock='foot',jnt_knee='shin',jnt_hip='thigh')[n.split('.')[0]];to[i]=ix[k+'.'+n.split('.')[1]]
RM=sparse.csr_matrix((RW.ravel(),(np.repeat(np.arange(len(RP)),4),to[RJ].ravel())),shape=(len(RP),nb))
_,f,inv=np.unique(P.round(5),axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);V=Q[f];Fw=inv[F];nv=len(V)
d,k=cKDTree(RP).query(V,k=10);wt=1/(d+.004)**2;wt/=wt.sum(1,keepdims=True)
W=(sparse.csr_matrix((wt.ravel(),(np.repeat(np.arange(nv),10),k.ravel())),shape=(nv,len(RP)))@RM).toarray()
e=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]]);A=sparse.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(nv,nv)).tocsr();A.data[:]=1;A=sparse.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
c=col[f];purple=np.clip((np.minimum(c[:,2]-c[:,1],c[:,0]*1.6-c[:,1])-.02)/.06,0,1)*(c[:,2]>c[:,0]*.9) if KIND=='robe' else np.zeros(nv)
for _ in range(3): purple=np.maximum(purple*.5,A@purple)
purple=np.clip(purple*1.4,0,1)
isear=[i for n,i in ix.items() if n.startswith('ear')];hd=ix['head']
for it in range(40):
    a=(np.full(nv,.5) if it<4 else np.zeros(nv));a=np.maximum(a,purple*.6);W=W*(1-a[:,None])+(A@W)*a[:,None]
# head is one solid piece above the ruff
t=np.clip((V[:,2]-.365)/.03,0,1)*(V[:,1]>.40);t=np.maximum(t,np.clip((V[:,1]-.545)/.02,0,1)*(V[:,2]>.27));er=W[:,isear].sum(1)
up=np.clip((V[:,1]-(ht[1]+(.565-L['hd'][0])*SC))/.03,0,1)*(np.abs(V[:,0]-cx)>.03)
H=np.zeros_like(W);H[:,hd]=1-up;
for s,o in ((1,'L'),(-1,'R')): H[(V[:,0]-cx)*s>0,ix['ear_01.'+o]]=up[(V[:,0]-cx)*s>0]
W=W*(1-t[:,None])+H*t[:,None]
# paws belong to their own side; cut the webs Meshy left where paws touch
low=(V[:,1]<.25)&(purple<.5);sd=np.where(V[:,0]>cx,1,-1)
for n,i in ix.items():
    if n.endswith('.L') or n.endswith('.R'):
        me=1 if n[-1]=='L' else -1;tw=ix[n[:-1]+('R' if me>0 else 'L')]
        if me>0:
            q1=low&(sd<0);W[q1,tw]+=W[q1,i];W[q1,i]=0;q2=low&(sd>0);W[q2,i]+=W[q2,tw];W[q2,tw]=0
cut=(low[Fw].all(1))&(np.abs(sd[Fw].sum(1))!=3)&(V[Fw][:,:,1].max(1)<.2);F=F[~cut];Fw=Fw[~cut];print('cut',cut.sum())
o=np.argsort(-W,1)[:,:4];w4=np.take_along_axis(W,o,1);w4/=w4.sum(1,keepdims=True);JJ=o[inv];WW=w4[inv]
def nrm(P,F):
    fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N=np.zeros_like(P)
    for k in range(3): np.add.at(N,F[:,k],fn)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
N=nrm(V,Fw)[inv]
out={'asset':{'version':'2.0','generator':'templu quad fit','copyright':'Rig and motion: Sphynx Cat by animalanimator.com, CC BY 4.0. Body made with Meshy for The Gate of Nyandor.'},'buffers':[{}],'bufferViews':[],'accessors':[],'meshes':[],'materials':[{'name':'coat'}],'nodes':j['nodes'],'scenes':j['scenes'],'scene':0,'skins':j['skins'],'animations':[]}
blob=bytearray()
def add(arr,ty,ct,norm=False,mm=False):
    arr=np.ascontiguousarray(arr)
    while len(blob)%4: blob.append(0)
    o=len(blob);blob.extend(arr.tobytes());out['bufferViews'].append({'buffer':0,'byteOffset':o,'byteLength':arr.nbytes});a={'bufferView':len(out['bufferViews'])-1,'componentType':ct,'count':len(arr),'type':ty}
    if norm:a['normalized']=True
    if mm:a['min']=np.atleast_1d(arr.min(0)).tolist();a['max']=np.atleast_1d(arr.max(0)).tolist()
    out['accessors'].append(a);return len(out['accessors'])-1
q=np.floor(WW*255+.5).astype(int);q[np.arange(len(q)),q.argmax(1)]+=255-q.sum(1)
n8=np.zeros((len(N),4),'i1');n8[:,:3]=np.round(N*127)
at=dict(POSITION=add(Q.astype('f4'),'VEC3',5126,mm=True),NORMAL=add(n8,'VEC3',5120,True),TEXCOORD_0=add(UV,'VEC2',5126),JOINTS_0=add(JJ.astype('u1'),'VEC4',5121),WEIGHTS_0=add(q.astype('u1'),'VEC4',5121,True));out['bufferViews'][1]['byteStride']=4
r8=np.zeros((len(Q),4),'u1');r8[:,0]=np.round(purple[inv]*255);at['_CLOTH']=add(r8,'VEC4',5121,True)
out['meshes'].append({'name':'Cat','primitives':[{'attributes':at,'indices':add(F.astype('u2').ravel(),'SCALAR',5123),'material':0}]})
old=[i for i,nd in enumerate(out['nodes']) if 'skin' in nd]
for nd in out['nodes']:
    nd.pop('mesh',None)
    if 'children' in nd: nd['children']=[c for c in nd['children'] if c not in old]
sn=out['scenes'][0]['nodes']=[c for c in out['scenes'][0]['nodes'] if c not in old]
for i in old: out['nodes'][i]={'name':f'unused_{i}'}
out['nodes'].append({'name':'Cat','mesh':0,'skin':0});sn.append(len(out['nodes'])-1)
for an in (j['animations'] if KIND=='bare' or True else []):
    if an['name'] in ('Cat_Swim','Cat_Bite_Attack'): continue
    ns=[];nc=[];ic={}
    for c in an['channels']:
        s=an['samplers'][c['sampler']];path=c['target']['path'];v=g.acc(s['output']).astype('f8');nd=j['nodes'][c['target']['node']];nn=nd.get('name','')
        if path=='scale' or any(x in nn for x in ('claw','tongue','eye','digit')) and path=='translation': continue
        if any(x in nn for x in ('claw','tongue')): continue
        const=np.abs(v-v[0]).max()<2e-4
        if path=='translation' and const and np.abs(v[0]-np.array(nd.get('translation',[0,0,0]))).max()<2e-4: continue
        if s['input'] not in ic: tt=g.acc(s['input']).astype('f4').ravel();ic[s['input']]=(add(tt,'SCALAR',5126,mm=True),tt)
        ti=ic[s['input']][0]
        if const:
            kk=('k',s['input'])
            if kk not in ic: ic[kk]=add(ic[s['input']][1][:1],'SCALAR',5126,mm=True)
            ti=ic[kk];v=v[:1]
        oo=add(np.round(np.clip(v,-1,1)*32767).astype('i2'),'VEC4',5122,True) if path=='rotation' else add(v.astype('f4'),'VEC3',5126)
        ns.append({'input':ti,'output':oo,'interpolation':s.get('interpolation','LINEAR')});nc.append({'sampler':len(ns)-1,'target':c['target']})
    out['animations'].append({'name':an['name'],'samplers':ns,'channels':nc})
out['skins'][0]['inverseBindMatrices']=add(ibm.transpose(0,2,1).reshape(-1,16).astype('f4'),'MAT4',5126)
out['buffers'][0]['byteLength']=len(blob);js=json.dumps(out,separators=(',',':')).encode();js+=b' '*(-len(js)%4);blob+=b'\0'*(-len(blob)%4)
open(OUT,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(blob))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(blob),0x4E4942)+blob);print(OUT,len(js)+len(blob),'verts',len(Q))
os.makedirs(TEX,exist_ok=True)
img('c').save(f'{TEX}/{KIND}-ginger.webp',quality=86)
if img('n'): img('n').resize((1024,1024),Image.LANCZOS).save(f'{TEX}/{KIND}-normal.webp',quality=88)
