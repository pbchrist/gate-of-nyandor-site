"""Makes the smaller parts' coats from the painted ones, so no credits are spent: fur is re-coloured along a ramp that keeps
its painted markings, and the robe can turn to sackcloth or take the Council's gold piping. python3 tools/tint-coats.py"""
import os,numpy as np
from PIL import Image
from scipy import ndimage as nd
H=os.path.dirname(os.path.abspath(__file__));C=os.path.join(H,'../assets/coats/')
h=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],'f4')/255
def ld(p,sz=1024): return np.asarray(Image.open(p).convert('RGB').resize((sz,sz),Image.LANCZOS)).astype('f4')/255
M={f:ld(f'{H}/masks/{f}.png') for f in('four','stand')}
def ramp(L,cs):
    x=np.linspace(0,1,len(cs));a=np.array([h(c) for c in cs]);return np.stack([np.interp(L,x,a[:,k]) for k in range(3)],2)
# name: (source per form, ramp dark->light, share of original colour kept, robe)
T={
 'axmar':('syrass','syrass',['#2a211c','#6d5a4a','#a8937c','#efe6d6'],.1,None),
 'vella':('chartruel','chartruel',['#3a2a1c','#8a6a44','#c9a878','#f6ead2'],.1,None),
 'vindra':('syrass','syrass',['#0f1420','#27314a','#4d5c7c','#c5cfde'],.05,None),
 'perran':('tabby','kaelen',['#4a4038','#a59582','#ded2c0','#fffaf0'],.15,None),
 'lyrell':('ginger','ginger',['#3a120a','#8f3214','#c9592a','#f3c493'],.3,None),
 'blueye':('syrass','syrass',['#8a5f5c','#bf938b','#dcb5aa','#f0d6cc'],.0,'gold'),
 'sablehook':('mokto','orachys',['#0c0c10','#26262c','#3f3f47','#8a8a92'],.05,'gold'),
 'goldmuzzle':('ginger','firetooth',['#3a2814','#7a5a2c','#b08a48','#e3c98a'],.15,'gold'),
 'shrikewhisker':('tabby','ginger',['#1f1a18','#5a4c44','#8f7f72','#e0d6c8'],.1,'gold'),
 'palechant':('chartruel','kaelen',['#a58f70','#dccaa6','#f3e6c9','#fffaf0'],.05,'gold'),
 'cloudpelt':('chartruel','bushymane',['#6a6d78','#aeb2be','#dcdfe6','#ffffff'],.0,'gold'),
 'firetooth':('ginger',None,['#5a2408','#c2601c','#f0a452','#fff6e8'],.35,'gold'),
 'bushymane':('chartruel',None,['#54565f','#a0a3ae','#d4d6de','#ffffff'],.0,'gold'),
 'kaelen':('chartruel',None,['#5a4636','#c4aa88','#eadcc2','#fffaf0'],.05,None),
 'ataxx':('syrass','syrass',['#20262e','#46525e','#74828e','#d6dde2'],.0,None),
 'ptaxx':('chartruel','bushymane',['#33343a','#75777f','#a9abb2','#ececee'],.0,'sack'),
 'vdath':('syrass','syrass',['#141b26','#3a4a5e','#5f7288','#a9b8c6'],.0,'sack'),
 'nonose':('syrass','orachys',['#08080b','#15151b','#25262e','#4a4b56'],.0,'sack'),
 'feryn':('tabby','soryn',['#241710','#5f412a','#94704e','#f4eadc'],.2,'sack'),
 'lyra':('syrass','orachys',['#0c0d12','#31333c','#5d606b','#b4b6bf'],.0,'sack'),
}
B={ # no robe
 'hort':['#5a4426','#a8864c','#d3b37a','#f3e4c4'],'cattinson':['#1d1a1a','#4a4442','#7e7570','#d8d0c8'],'spur':['#2a1408','#a4581c','#e0953f','#ffe9c4'],'tuftwallow':['#3a3734','#7f7a74','#b5aea5','#f0ebe2']}
def fur(I,m,cs,keep,out):
    L=I.mean(2);v=L[m<.3];lo,hi=np.percentile(v,3),np.percentile(v,97);n=np.clip((L-lo)/(hi-lo),0,1);r=ramp(n,cs)
    if out=='blueye': n=.62+(n-.5)*.35; r=ramp(np.clip(n,0,1),cs)
    return r*(1-keep)+I*keep
def pinks(I): return np.clip((I[...,0]-I[...,1]-.16)/.1,0,1)*np.clip((I[...,2]-I[...,1]+.03)/.06,0,1)
if __name__=='__main__':
    for n,(q,s,cs,k,robe) in T.items():
        for form,src in(('four',q),('stand',s)):
            if not src: continue
            I=ld(f'{C}{form}-{src}.webp');m=M[form][...,1];band=M[form][...,0];f=fur(I,m,cs,k,n);p=(pinks(I)*(1-m))[...,None]*.7;f=f*(1-p)+I*p
            base=ld(f'{C}{form}-syrass.webp');L=base.mean(2,keepdims=True);rb=base
            if robe=='sack':
                y,x=np.mgrid[0:1024,0:1024];w=.86+.14*np.sin(x*1.9)*np.sin(y*1.9);hf=L/np.maximum(nd.gaussian_filter(L,(10,10,0)),.02);rb=np.clip(.52*np.clip(hf,.55,1.4)*np.array([1.,.86,.64])*w[...,None],0,1)
            if robe=='gold': b=band[...,None];rb=rb*(1-b)+np.array([.86,.62,.22])*b
            o=f*(1-m[...,None])+rb*m[...,None];Image.fromarray((np.clip(o,0,1)*255).astype('u1')).save(f'{C}{form}-{n}.webp',quality=84)
    I=ld(f'{C}bare-ginger.webp')
    for n,cs in B.items(): o=fur(I,np.zeros((1024,1024)),cs,.12,n);p=pinks(I)[...,None]*.7;o=o*(1-p)+I*p;Image.fromarray((np.clip(o,0,1)*255).astype('u1')).save(f'{C}bare-{n}.webp',quality=84)
