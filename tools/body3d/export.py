import numpy as np,json,base64,trimesh,fast_simplification
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
z=np.load('full.npz');rig=json.load(open('rig.json'));BN=rig['BN'];H={k:np.array(v) for k,v in rig['H'].items()};T={k:np.array(v) for k,v in rig['T'].items()}
V=z['V'];VF=z['VF'];F=z['F'];NR=z['NR'];W=z['W'];cav=z['cav'];N=len(V)
E=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);A=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(N,N)).tocsr();A.data[:]=1;deg=np.asarray(A.sum(1)).ravel();deg[deg==0]=1
smooth=lambda a,k:[a:=(.4*a+.6*(A@a)/(deg[:,None] if a.ndim>1 else deg)) for _ in range(k)][-1]
x,y,zz=V.T;ax=np.abs(x);w=lambda n:W[:,BN.index(n)] if n in BN else W[:,BN.index(n+'L')]+W[:,BN.index(n+'R')]
Vm=V*np.array([1,1,1]);Vm[:,0]=ax   # mirrored to the left side
def along(a,b):d=b-a;L=np.linalg.norm(d);d=d/L;return ((Vm-a)@d),L,d
MU=['none','chest','abdominals','obliques','traps','middle back','lats','lower back','shoulders','biceps','triceps','forearms','glutes','quadriceps','hamstrings','adductors','abductors','calves','neck']
M=np.zeros((N,len(MU)));S=lambda a,b,v:np.clip((v-a)/(b-a),0,1)
lab=np.zeros(N,int);fr=NR[:,2]
sho=H['upperarm01.L'];elb=H['lowerarm01.L'];wr=H['wrist.L'];hip=H['upperleg01.L'];kn=H['lowerleg01.L'];an=H['foot.L']
tor=w('pel')+w('sp1')+w('sp2')+w('ch')+w('cl')+w('sh')*.6
front=(NR[:,2]>-.15)
zc=np.interp(y,[1,3,4.5,6],[.1,.15,.2,.1])
isF=zz>zc
u,L,d=along(sho,elb);armd=u/L
# arm local forward: biceps side = toward the forearm flexion side
fd=(wr-elb);fd/=np.linalg.norm(fd);bi=fd-d*np.dot(fd,d);bi/=np.linalg.norm(bi)
q=(Vm-sho)@bi-0
arm=w('ua1')+w('ua2');T_=tor>.5
for i in range(N):
    k=0
    if W[i,BN.index('hd')]>.5:k=0
    elif w('nk')[i]>.55 and y[i]>6.7: k=4 if not isF[i] else 18
    elif T_[i]:
        if isF[i]:
            if y[i]>4.55-.25*(ax[i]>1.6) and ax[i]<2.55 and y[i]<6.15:k=1
            elif y[i]>1.35 and y[i]<=4.6:k=2 if ax[i]<.98 else 3 if y[i]<4.0 else 6
            elif y[i]>=6.15:k=4
        else:
            if y[i]>5.0-.0 and ax[i]<2.3-(6.3-y[i])*1.05:k=4
            elif y[i]>4.4 and ax[i]<1.55:k=5
            elif y[i]>2.75 and ax[i]>.75 or y[i]>3.4:k=6 if y[i]<5.4 else 5
            elif y[i]>1.55:k=7 if ax[i]<1.15 else 3
        if k in(1,5,6,4) and ax[i]>1.75 and y[i]>5.25:k=8
        if y[i]<=1.9 and not isF[i] and y[i]>-.6 and NR[i,2]<.35:k=12 if (y[i]<1.35 or ax[i]>.5) else 7
    lab[i]=k
fa=w('fa1')+w('fa2')
g=arm>.5;lab[g]=np.where(armd[g]<.47,8,np.where(q[g]>0.02,9,10))
g2=(w('sh')>.4)&(ax>1.9);lab[g2]=8
g=fa>.5;uu,LL,_=along(elb,wr);lab[g&(uu/LL<.8)]=11
# legs
th=w('th1')+w('th2');u,L,d=along(hip,kn);t=u/L
c=hip+np.outer(np.clip(u,-1,L),d);r=Vm-c;side=r[:,0];fw=r[:,2]
g=(th>.5)
ang=np.degrees(np.arctan2(fw,side))   # 90 front, 0 outside, 180 inside, -90 back
l=np.where((ang>-22)&(ang<140),13,14);l=np.where(((ang>=140)|(ang<-150))&(t<.62),15,l);l=np.where((t>.93)&(ang>0),0,l)
lab[g]=l[g]
gl=((th>.3)|(w('pel')>.3))&(y<1.75)&(y>-.75)&(((ang<5)&(ang>-172)&(fw<.35)))&(NR[:,2]<.4);lab[gl]=12
ab=((th>.3)|(w('pel')>.3))&(y<1.8)&(y>.55)&(ang>-38)&(ang<35)&(ax>1.1);lab[ab]=16
g=w('sk')>.5;u,L,d=along(kn,an);t=u/L;c=kn+np.outer(u,d);r=Vm-c;ang=np.degrees(np.arctan2(r[:,2],r[:,0]))
lab[g]=0;lab[g&(t>.03)&(t<.62)&((ang<18)|(ang>158))]=17
M[np.arange(N),lab]=1;M=smooth(M,5)
o=np.argsort(-M,1)[:,:3];mw=np.take_along_axis(M,o,1)
# drop 'none'
top=[];tw=[]
M2=M.copy();M2[:,0]=0;o=np.argsort(-M2,1)[:,:2];mw=np.take_along_axis(M2,o,1)
sep=1-np.clip((M.max(1)-.5)*2.2,0,1)   # border between two muscles
# ---- shorts and hair as signed distances (0 = edge)
u,L,d=along(hip,kn);tt=np.clip((1.35-y)/1.3,0,1)
hem=.46*L-u;waist=1.62+.12*zz-y
shorts=np.where(ax>3.4,-1,np.minimum(waist,hem));shorts=np.where((w('ha')+w('fa1')+w('fa2')+w('ua1')+w('ua2')+w('sh'))>.25,-1,shorts)
hx=V-np.array([0,8.45,.35])
hair=(hx[:,1]-.12-.62*np.clip(hx[:,2],-.35,2)+np.where(hx[:,2]<-.1,.55*np.clip(-hx[:,2]-.1,0,1.1),0))
hair=np.where((hx[:,2]>.45),hx[:,1]-.42-.30*(hx[:,2]-.45)*0-.12*(1-np.clip(ax/.6,0,1)),np.where(hx[:,2]>0.0,hx[:,1]-.10-.32*(hx[:,2]/.45),hx[:,1]+np.clip(-hx[:,2]*.95,0,.75)-.10))
hair=np.where(W[:,BN.index('hd')]>.3,hair,-1);hair=np.where((ax>.80)&(hx[:,2]>-.5)&(hx[:,2]<.35)&(hx[:,1]<.38),-1,hair);hair=smooth(hair,2)
sg=np.clip(shorts/.25,0,1)[:,None]
# cloth: smooth the body under the shorts and push it out a little
VS=V.copy()
for _ in range(10):VS=np.where(sg>0,.5*VS+.5*(A@VS)/deg[:,None],V)
dV=(VS-V)*sg+NR*sg*.075
hg=np.clip(hair/.12,0,1)[:,None];dV+=NR*hg*.09
V=V+dV;VF=VF+dV
m=trimesh.Trimesh(V,F,process=False);NR=m.vertex_normals
NR=smooth(NR,1);NR/=np.linalg.norm(NR,axis=1)[:,None]+1e-9
# ---- ambient shading: how closed-in each spot is (rays against the bind mesh would be slow, so use cavity)
dsh=np.linalg.norm(Vm-(H['upperarm01.L']+np.array([-.35,-.5,0])),axis=1);k_=np.clip((2.3-dsh)/1.1,0,1);cav=np.where(cav<0,cav*(1-.92*k_),cav)   # the armpit fold would show as a bruise once the arm moves
sh=np.clip(.5+.5*cav,0,1)
# ---- fewer triangles
pts,fs=fast_simplification.simplify(V.astype(np.float32),F.astype(np.int32),target_count=13500,agg=4)
tr=cKDTree(V);_,ix=tr.query(pts);print('verts',len(pts),'tris',len(fs))
n=len(pts);P=pts;Nn=NR[ix]
We=W[ix];o4=np.argsort(-We,1)[:,:4];w4=np.take_along_axis(We,o4,1);w4/=w4.sum(1,keepdims=True)
q8=np.round(w4*255).astype(int);q8[:,0]+=255-q8.sum(1)
dF=(VF-V)[ix]
R=5.2;pmin=P.min(0);ps=(P.max(0)-pmin).max()
buf=b''
def add(a):
    global buf;b=a.tobytes();b+=b'\0'*((4-len(b)%4)%4);off=len(buf);buf+=b;return off
off=dict(p=add(np.round((P-pmin)/ps*65535).astype('<u2')),n=add(np.round(Nn*127).astype('i1')),f=add(np.round(dF*100).clip(-127,127).astype('i1')),
 bi=add(o4.astype('u1')),bw=add(q8.astype('u1')),mi=add(o[ix].astype('u1')),mw=add(np.round(mw[ix]*255).astype('u1')),
 c=add(np.c_[np.round(sh[ix]*255),np.round(sep[ix]*255),np.round((np.clip(shorts[ix]/.5,-1,1)*.5+.5)*255),np.round((np.clip(hair[ix]/.3,-1,1)*.5+.5)*255)].astype('u1')),
 i=add(fs.astype('<u2')))
J=dict(n=n,t=len(fs),pmin=pmin.round(4).tolist(),ps=round(float(ps),4),off=off,bn=BN,mu=MU,
 j={k:np.array(v).round(3).tolist() for k,v in dict(root=H['spine05']*0+np.array([0,1.15,-.04]),sp2=H['spine03'],ch=H['spine01'],nk=H['neck01'],hd=H['head'],top=T['head'],cl=H['clavicle.L'],sh=H['shoulder01.L'],ua=H['upperarm01.L'],um=H['upperarm02.L'],el=H['lowerarm01.L'],fm=H['lowerarm02.L'],wr=H['wrist.L'],hp=H['upperleg01.L'],tm=H['upperleg02.L'],kn=H['lowerleg01.L'],an=H['foot.L'],toe=np.mean([H['toe%d-1.L'%q] for q in(1,2,3,4,5)],0),eye=H['eye.L']).items()},
 grip={k:np.array(v).round(4).tolist() for k,v in rig['grip']['L'].items()})
raw=base64.b64encode(buf).decode();json.dump(dict(m=J,b=raw),open('body.json','w'),separators=(',',':'));print('bytes',len(buf),'b64',len(raw))
# preview
col=np.array([[.8,.8,.8],[.9,.3,.25],[.95,.75,.2],[.7,.6,.1],[.3,.5,.9],[.2,.8,.8],[.5,.3,.9],[.3,.8,.3],[.95,.5,.2],[.2,.3,.8],[.8,.2,.6],[.5,.8,.5],[.9,.4,.6],[.2,.7,.5],[.6,.4,.2],[.9,.9,.3],[.4,.9,.9],[.6,.2,.2],[.5,.5,.5]])
C=(col[o[ix][:,0]]*mw[ix][:,:1]+col[o[ix][:,1]]*mw[ix][:,1:]+.8*(1-mw[ix].sum(1,keepdims=True)))
C2=np.repeat((.62+.38*sh[ix])[:,None],3,1);C2[shorts[ix]>0]=.16;C2[hair[ix]>0]=.2
vs=[[a,0,xo,0,0,.5,0,.105] for a,xo in((0,-.7),(3.14,.0),(1.2,.62))]
json.dump(dict(P=P.ravel().tolist(),N=Nn.ravel().tolist(),I=fs.ravel().tolist(),C=C.ravel().tolist(),views=vs),open('m.json','w'))
json.dump(dict(P=P.ravel().tolist(),N=Nn.ravel().tolist(),I=fs.ravel().tolist(),C=C2.ravel().tolist(),views=vs),open('m2.json','w'))
