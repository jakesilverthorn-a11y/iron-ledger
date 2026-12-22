"""MakeHuman CC0 base mesh -> small skinned body for the app (positions, normals, 4 bone weights, fist morph, muscle id, shading)."""
import json,base64,sys,numpy as np,trimesh,fast_simplification
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from load import load
V,gs=load(1.0)
import os
TD='mhr/makehuman/data/targets/'
def ap(fn,w):
    n=0
    for l in open(TD+fn+'.target'):
        p=l.split()
        if len(p)==4 and p[0][0]!='#':V[int(p[0])]+=w*np.array([float(x) for x in p[1:]]);n+=1
for s_ in 'lr':
    for f,w in(('upperarm-muscle-incr',.75),('upperarm-shoulder-muscle-incr',.7),('lowerarm-muscle-incr',.6),('upperleg-muscle-incr',.55),('lowerleg-muscle-incr',.6),('hand-scale-incr',.35)):ap('armslegs/%s-%s'%(s_,f),w)
for f,w in(('torso/torso-muscle-dorsi-incr',.7),('torso/torso-muscle-pectoral-incr',.75),('torso/torso-vshape-incr',.45),('stomach/stomach-tone-incr',.9),('neck/neck-scale-horiz-incr',.35)):ap(f,w)
S=json.load(open('mh/default.mhskel'));B=S['bones'];JV=S['joints']
jp=lambda j:V[JV[j]].mean(0)
H={n:jp(o['head']) for n,o in B.items()};T={n:jp(o['tail']) for n,o in B.items()}
N=13380;V0=V[:N].copy()
W=json.load(open('mh/default_weights.mhw'))['weights']
F=[];[F.extend([[f[0],f[1],f[2]],[f[0],f[2],f[3]]] if len(f)==4 else [f]) for f in gs['body']];F=np.array(F)
# ---- bones we keep
BN=['pel','sp1','sp2','ch','nk','hd']+[b+s for s in 'RL' for b in('cl','sh','ua1','ua2','fa1','fa2','ha','th1','th2','sk','ft','to')]
def mp(n):
    s=n[-1] if n[-2:] in('.L','.R') else '';b=n[:-2] if s else n
    if b in('root','pelvis'):return 'pel'
    if b=='spine05':return 'sp1'
    if b=='spine04':return 'sp1'
    if b in('spine03','spine02'):return 'sp2'
    if b in('spine01','breast'):return 'ch'
    if b in('neck01','neck02'):return 'nk'
    d={'clavicle':'cl','shoulder01':'sh','upperarm01':'ua1','upperarm02':'ua2','lowerarm01':'fa1','lowerarm02':'fa2','wrist':'ha','upperleg01':'th1','upperleg02':'th2','lowerleg01':'sk','lowerleg02':'sk','foot':'ft'}
    if b in d:return d[b]+s
    if b.startswith('finger') or b.startswith('metacarpal'):return 'ha'+s
    if b.startswith('toe'):return 'to'+s
    return 'hd'
WM=np.zeros((N,len(BN)))
for n,l in W.items():
    k=BN.index(mp(n))
    for i,w in l:
        if i<N:WM[i,k]+=w
WM/=WM.sum(1,keepdims=True)+1e-9
# ---- fist
VF=V0.copy()
def rot(a,t):
    a=a/np.linalg.norm(a);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
grip={}
for s in 'LR':
    k1=[H['finger%d-1.%s'%(f,s)] for f in(2,3,4,5)];wr=H['wrist.'+s]
    across=k1[3]-k1[0];across/=np.linalg.norm(across);fd=np.mean([T['finger%d-1.%s'%(f,s)]-H['finger%d-1.%s'%(f,s)] for f in(3,4)],0);fd/=np.linalg.norm(fd)
    pn=np.cross(fd,across);pn/=np.linalg.norm(pn)
    # palm side: thumb tip lies on the palm side
    if np.dot(T['finger1-3.'+s]-np.mean(k1,0),pn)<0:pn=-pn
    M={}
    ax=np.cross(fd,pn)
    for f in(2,3,4,5):
        P=np.eye(4)
        for j,a in zip((1,2,3),(66,92,62)):
            n='finger%d-%d.%s'%(f,j,s);R=np.eye(4);R[:3,:3]=rot(ax,np.radians(a));h=H[n];X=np.eye(4);X[:3,3]=h;Y=np.eye(4);Y[:3,3]=-h
            P=P@X@R@Y;M[n]=P.copy()
    P=np.eye(4);td=T['finger1-2.'+s]-H['finger1-2.'+s];td/=np.linalg.norm(td)
    for j,(axv,a) in zip((1,2,3),((across,0),(np.cross(td,pn),0),(np.cross(td,pn),0))):
        n='finger1-%d.%s'%(j,s);R=np.eye(4)
        tgt=np.mean([H['finger2-2.'+s],H['finger3-2.'+s]],0)*0+ (H['finger2-1.'+s]+pn*0.42+fd*0.12)
        if j==1:
            h=H[n];d0=T['finger1-3.'+s]-h;d1=(H['finger3-1.'+s]+pn*.62+fd*.10)-h;d0/=np.linalg.norm(d0);d1/=np.linalg.norm(d1);c=np.cross(d0,d1);an=np.arcsin(min(1,np.linalg.norm(c)))
            R[:3,:3]=rot(c,an*.9)
        X=np.eye(4);X[:3,3]=H[n];Y=np.eye(4);Y[:3,3]=-H[n];P=P@X@R@Y;M[n]=P.copy()
    acc=np.zeros((N,3));ws=np.zeros(N)
    for n,m in M.items():
        for i,w in W.get(n,[]):
            if i<N:acc[i]+=w*(m@np.r_[V0[i],1])[:3];ws[i]+=w
    VF+=acc-ws[:,None]*V0
    grip[s]=dict(c=(np.mean(k1,0)+pn*.36+fd*.10).tolist(),ax=across.tolist(),pn=pn.tolist())
# ---- normals, cavity shading on the full mesh
m=trimesh.Trimesh(V0,F,process=False);NR=m.vertex_normals.copy()
E=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);A=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(N,N)).tocsr();A.data[:]=1
deg=np.asarray(A.sum(1)).ravel();deg[deg==0]=1
sm=V0.copy()
for _ in range(14):sm=(A@sm)/deg[:,None]
cav=((V0-sm)*NR).sum(1);cav=np.clip(cav/.16,-1,1)
for _ in range(2):cav=.5*cav+.5*(A@cav)/deg
# sharpen the muscle relief
d=np.clip(((V0-sm)*NR).sum(1),-.12,.12);body=1-WM[:,BN.index('hd')]-WM[:,BN.index('haL')]-WM[:,BN.index('haR')]-WM[:,BN.index('ftL')]-WM[:,BN.index('ftR')]
off=(NR*(d*np.clip(body,0,1)*.55)[:,None]);V0=V0+off;VF=VF+off
m=trimesh.Trimesh(V0,F,process=False);NR=m.vertex_normals.copy()
np.savez('full.npz',V=V0,VF=VF,F=F,NR=NR,W=WM,cav=cav)
json.dump(dict(BN=BN,H={k:v.tolist() for k,v in H.items()},T={k:v.tolist() for k,v in T.items()},grip=grip),open('rig.json','w'))
print('ok',np.abs(VF-V0).max(),grip)
