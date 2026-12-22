import json,numpy as np
def load(mus=1.0):
    V=[];F=[];g=None;gs={}
    for l in open('mh/base.obj'):
        if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '):g=l.split()[1]
        elif l.startswith('f '):
            f=[int(p.split('/')[0])-1 for p in l.split()[1:]];gs.setdefault(g,[]).append(f)
    V=np.array(V)
    for fn,w in(('caucasian-male-young',1),('universal-male-young-maxmuscle-averageweight',mus)):
        for l in open('mh/%s.target'%fn):
            p=l.split()
            if len(p)==4 and p[0][0]!='#':V[int(p[0])]+=w*np.array([float(x) for x in p[1:]])
    return V,gs
if __name__=='__main__':
    V,gs=load();print({k:len(v) for k,v in gs.items()} if len(gs)<12 else list((k,len(v)) for k,v in gs.items())[:8])
    b=gs['body'];used=np.unique([i for f in b for i in f]);print(len(b),len(used),V[used].min(0),V[used].max(0))
    S=json.load(open('mh/default.mhskel'));print(S.keys());J=S['joints'];
    jp=lambda j:V[J[j]].mean(0)
    for n,o in S['bones'].items():
        if not any(k in n for k in('finger','toe','face','levator','oris','orbic','risor','temporalis','eye','special','tongue','jaw','.R')):print(n,o['parent'],jp(o['head']).round(2),jp(o['tail']).round(2))
    W=json.load(open('mh/default_weights.mhw'));print(W.keys(),len(W['weights']))
