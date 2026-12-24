"""Puts each character's repainted fur under the same canon robe. usage: compose.py <orig.glb> <posed.glb> <out prefix> name=tex.png:trim ..."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import *;import io
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
R=2048
g=G(sys.argv[1]);m=g.j['materials'][0];t=m['pbrMetallicRoughness']['baseColorTexture']['index'];O=np.asarray(Image.open(io.BytesIO(g.img(g.j['textures'][t]['source']))).convert('RGB').resize((R,R),Image.LANCZOS)).astype('f4')/255
q=G(sys.argv[2]);a=q.j['meshes'][0]['primitives'][0];P=q.acc(a['attributes']['POSITION']);UV=q.acc(a['attributes']['TEXCOORD_0']);F=q.acc(a['indices']).astype(int).reshape(-1,3);CL=q.acc(a['attributes']['_CLOTH'])[:,0].astype('f4')/255
# bind position + cloth per texel at 1024
r=1024;uv=UV*r;A,B,C=uv[F[:,0]],uv[F[:,1]],uv[F[:,2]];e1=B-A;e2=C-A;ar=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])/2;n=np.minimum(np.maximum(6,(ar*3).astype(int)),6000);idx=np.repeat(np.arange(len(F)),n);rr=np.random.default_rng(1).random((len(idx),2),'f4');s=np.sqrt(rr[:,0]);w=np.stack([1-s,s*(1-rr[:,1]),s*rr[:,1]],1)
U=(uv[F[idx]]*w[:,:,None]).sum(1).astype(int).clip(0,r-1);X=(P[F[idx]]*w[:,:,None]).sum(1);c=(CL[F[idx]]*w).sum(1)
pos=np.zeros((r,r,3),'f4');cl=np.zeros((r,r),'f4');has=np.zeros((r,r),bool);pos[U[:,1],U[:,0]]=X;cl[U[:,1],U[:,0]]=c;has[U[:,1],U[:,0]]=True
ii=nd.distance_transform_edt(~has,return_distances=False,return_indices=True);pos=pos[ii[0],ii[1]];cl=cl[ii[0],ii[1]]
up=lambda x:nd.zoom(x,(2,2)+(1,)*(x.ndim-2),order=1)
def purple(I): return np.clip((np.minimum(I[...,2]-I[...,1],I[...,0]*1.7-I[...,1])-.012)/.05,0,1)*np.clip((I[...,2]-I[...,0]*.82)/.03,0,1)
pt=nd.gaussian_filter(purple(O),2);pt=np.clip((pt-.3)/.3,0,1);vc=up(cl);mask=np.where(vc>.75,1,np.where(vc<.12,0,pt));mask=nd.gaussian_filter(mask.astype('f4'),1.2)
# gold piping: a narrow band of cloth along every free edge
ml=mask[::2,::2];cloth=(ml>.5)&has;fur=(ml<=.5)&has
fp=pos[fur];cp=pos[cloth];k=np.random.default_rng(2).permutation(len(fp))[:150000]
free=cKDTree(fp[k]);d,_=free.query(cp,distance_upper_bound=.03);D=np.full((r,r),1.,'f4');D[cloth]=np.minimum(d,1)
# hem and cuff bands by height so hidden gaps under the robe still get trim
D=D[ii[0],ii[1]];np.save('/tmp/D.npy',D)
band=up(np.clip((.0135-D)/.003,0,1)*np.clip((D-.0005)/.001,0,1))
band=nd.gaussian_filter(band,1)
mm=mask[...,None]
lumO=O.mean(2,keepdims=True)
robe=np.clip(O*np.array([1.22,1.15,1.42])+.012,0,1)
hf=lumO/np.maximum(nd.gaussian_filter(lumO,(6,6,0)),.02)
yy,xx=np.mgrid[0:R,0:R];wp=up(pos)
knit=.82+.18*np.sin(wp[...,1]*900)*np.sin(wp[...,0]*700+wp[...,2]*700+np.sin(wp[...,1]*450)*1.2)
for s in sys.argv[4:]:
    name,f=s.split('=');f,trim=f.split(':');I=np.asarray(Image.open(f).convert('RGB').resize((R,R),Image.LANCZOS)).astype('f4')/255 if f!='-' else O.copy()
    pu=nd.gaussian_filter(purple(I),2);pu=np.clip((pu-.15)/.3,0,1)*(1-mask)
    fw=(1-mask)*(1-pu)+1e-6;near=np.stack([nd.gaussian_filter(I[...,k]*fw,24)/nd.gaussian_filter(fw,24) for k in range(3)],2)
    I=I*(1-pu[...,None])+near*np.clip(hf,.7,1.3)*pu[...,None]
    rb=robe
    if trim=='grey': L=.34*np.clip(hf,.55,1.5);rb=np.clip(L*np.array([1.0,.97,.93])*knit[...,None],0,1)
    if trim=='white': L=robe.mean(2,keepdims=True);rb=np.clip((L*1.6+.52)*np.array([1.0,.985,.95]),0,1)
    if trim=='gold': b=band[...,None];rb=rb*(1-b)+np.array([.86,.62,.22])*np.clip(hf,.7,1.3)*b
    o=I*(1-mm)+rb*mm;Image.fromarray((np.clip(o,0,1)*255).astype('u1')).resize((1536,1536) if name.endswith('leba') else (1024,1024),Image.LANCZOS).save(f'{sys.argv[3]}{name}.webp',quality=86);print(name)
Image.fromarray((np.stack([band,mask,mask*0],2)*255).astype('u1')).resize((512,512)).save(f'/tmp/cat/mask-{os.path.basename(sys.argv[3])}.png')
