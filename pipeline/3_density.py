import numpy as np
from pyproj import Transformer
from scipy import ndimage as nd
b=np.load('b.npz');r=np.load('r.npz');X0,Z0,F=-7*3072,-7*3072,48;h,w=r['n'].shape;T=Transformer.from_crs(4326,32642,always_xy=True)
ci=((b['cen'][:,1]-Z0)//F).astype(int);cj=((b['cen'][:,0]-X0)//F).astype(int);m=(ci>=0)&(cj>=0)&(ci<h)&(cj<w)&(b['ar']<3000)
g=lambda v:np.bincount((ci*w+cj)[m],weights=v[m],minlength=h*w).reshape(h,w)
n=g(np.ones(len(ci)));la=g(np.log(b['ar']));A=g(b['ar']);u=lambda v:nd.gaussian_filter(v,2.2)
D=u(n)/.2304;G=np.exp(u(la)/(u(n)+1e-9));V=u(A)/2304
np.savez('f.npz',D=D,G=G,V=V)
low=[('Machar Colony',24.8650,66.9745),('Lyari',24.8685,66.9948),('Bihar Colony',24.8741,66.9868),('Orangi Sector 4',24.9329,66.9988),('Orangi Sector 11',24.9414,66.9951),('Orangi Sector 15',24.9513,66.9978),('Azam Basti',24.8475,67.074),('Chanesar Goth',24.8500,67.0605),('Qasba Colony',24.9401,67.0208),('Islamia Colony',24.9523,67.0323),('Sher Shah',24.8843,66.9868),('Manzoor Colony',24.8503,67.0862),('Shireen Jinnah',24.8174,67.0),('Hijrat Colony',24.8366,67.0234),('Bhutta Village',24.8255,66.995),('Ibrahim Hyderi',24.7937,67.1434),('Rehri Goth',24.8159,67.2281),('Bhittai Colony',24.8127,67.108),('Ittehad Town',24.9746,66.9535),('Essa Nagri',24.9041,67.0651),('Madina Basti',24.9219,66.9923),('Khuda Basti',24.8739,67.0019)]
pl=[('DHA 6',24.797,67.0616),('DHA 5',24.8072,67.046),('DHA 4',24.8234,67.0581),('PECHS 2',24.8703,67.0554),('Nazimabad 3',24.9155,67.0274),('N Nazimabad',24.94,67.044),('Gulshan',24.92,67.095),('FB Area',24.9287,67.0682),('Johar',24.9218,67.1328),('New Karachi',24.9845,67.0692),('Saadi Town',24.9683,67.1721),('Clifton 3',24.8101,67.0249),('Clifton 5',24.8206,67.0282),('Garden',24.8819,67.0299),('Saddar',24.859,67.0312),('Civil Lines',24.8471,67.0285),('Liaquatabad',24.9082,67.0358)]
for t,L in(('LOW',low),('PLANNED',pl)):
    print(t)
    for nm,a,o in L:
        x,y=T.transform(o,a);i=int((-(y-float(r['OY']))-Z0)//F);j=int((x-float(r['OX'])-X0)//F);s=np.s_[i-4:i+5,j-4:j+5]
        z=(D[s]>42)&(G[s]<62);print(f"  {nm:18} per ha {D[s].mean():5.0f}  typical m2 {G[s].mean():5.0f}  cover {V[s].mean():.2f}  share {z.mean():.2f} survey {r['aoi'][i,j]} {r['y'][s].mean():.2f}")
z=(D>42)&(G<62);print('km2',z.sum()*F*F/1e6,'bld',(n*z).sum(),'of',n.sum(),'inside survey: overlap',(z&r['y']).sum()/max(1,r['y'].sum()))
