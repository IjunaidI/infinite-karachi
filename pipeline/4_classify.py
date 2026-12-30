# stage 2: styles, floors, roads, polygons, names -> 3 km tiles
import duckdb,numpy as np,shapely,pickle,time,json,gzip,base64,os,struct,collections,re
from pyproj import Transformer
from scipy import ndimage as nd
from skimage.draw import polygon as pg
from skimage.measure import block_reduce
from PIL import Image,ImageDraw
t0=time.time();L=lambda *a:print(round(time.time()-t0),*a,flush=True)
r=np.load('r.npz');b=dict(np.load('b.npz'));f=np.load('f.npz');OX,OY=float(r['OX']),float(r['OY']);X0,X1,Z0,Z1=-7*3072,8*3072,-7*3072,5*3072
T=Transformer.from_crs(4326,32642,always_xy=True)
def xz(la,lo):x,y=T.transform(lo,la);return x-OX,-(y-OY)
c=duckdb.connect('ov.db',read_only=True);c.execute('LOAD spatial');P="ST_AsWKB(ST_Transform(geometry,'EPSG:4326','EPSG:32642',always_xy:=true))"
def geo(q):
    R=c.execute(q).fetchnumpy();g=shapely.from_wkb(np.array([bytes(z) for z in R['w']],dtype=object));return R,shapely.transform(g,lambda a:np.c_[a[:,0]-OX,-(a[:,1]-OY)])
F=48;h,w=r['n'].shape;gy,gx=np.mgrid[0:h,0:w];CX=X0+(gx+.5)*F;CZ=Z0+(gy+.5)*F;dn=lambda m:r['M_'+m].reshape(h,4,w,4).mean((1,3))
near=lambda la,lo,rad:np.hypot(CX-xz(la,lo)[0],CZ-xz(la,lo)[1])<rad
def seg(p,q,rad):
    a=np.array(xz(*p));d=np.array(xz(*q))-a;t=np.clip(((CX-a[0])*d[0]+(CZ-a[1])*d[1])/(d@d),0,1);return np.hypot(CX-a[0]-t*d[0],CZ-a[1]-t*d[1])<rad
cbd=seg((24.8490,66.9985),(24.8535,67.0165),230);oldq=near(24.8555,67.0030,900)|near(24.8590,67.0120,650);sad=near(24.8600,67.0270,1000)|near(24.8540,67.0230,600)
D,G,V=f['D'],f['G'],f['V'];sv=dn('inf17')>.4;est=(D>30)&(G<70)&(dn('ind')<.5)&~oldq&~sad&~cbd&~sv;est=nd.binary_opening(est,np.ones((3,3)));est&=~sv
L('survey km2',sv.sum()*F*F/1e6,'est km2',est.sum()*F*F/1e6)
for nm,a,o in[('DHA6',24.797,67.0616),('DHA5',24.8072,67.046),('DHA4',24.8234,67.0581),('PECHS',24.8703,67.0554),('Naz3',24.9155,67.0274),('NNaz',24.94,67.044),('Gulshan',24.92,67.095),('FB',24.9287,67.0682),('Johar',24.9218,67.1328),('NewKhi',24.9845,67.0692),('Saadi',24.9683,67.1721),('Garden',24.8819,67.0299),('Liaq',24.9082,67.0358),('Machar',24.8650,66.9745),('Lyari',24.8685,66.9948),('Bihar',24.8741,66.9868),('O4',24.9329,66.9988),('Azam',24.8475,67.074),('Rehri',24.8159,67.2281),('Bhutta',24.8255,66.995),('Essa',24.9041,67.0651),('IbH',24.7937,67.1434)]:
    x,z=xz(a,o);i=int((z-Z0)//F);j=int((x-X0)//F);s=np.s_[i-4:i+5,j-4:j+5];print('  ',nm,round(est[s].mean(),2),round(sv[s].mean(),2),end='')
print()
wat=dn('wat')>.5;sea=dn('sea')>.5;beach=dn('beach')>.4;empty=D<3
Z=np.where(empty,0,1).astype(np.uint8)
Z[(V>.18)&(G>125)&~empty]=7;Z[cbd]=6;Z[oldq&~cbd]=4;Z[sad&~cbd&~oldq]=5;Z[est]=3;Z[sv]=2;Z[dn('ind')>.5]=8;Z[dn('mil')>.6]=11;Z[dn('park')>.5]=9;Z[dn('cem')>.5]=10;Z[(dn('wood')>.4)&empty]=12;Z[beach]=13;Z[sea]=15
# ---- buildings
name,cls=pickle.load(open('bn.pkl','rb'));cen=b['cen'];ar=b['ar'];W=b['w'].copy();Dp=b['d'].copy();yaw=b['yaw'];rq=b['rq'];fl=b['fl'];N=len(ar);rng=np.random.default_rng(3);u1=rng.random(N);u2=rng.random(N)
ins=(cen[:,0]>=X0)&(cen[:,0]<X1)&(cen[:,1]>=Z0)&(cen[:,1]<Z1);ii=np.clip(((cen[:,1]-Z0)//F).astype(int),0,h-1);jj=np.clip(((cen[:,0]-X0)//F).astype(int),0,w-1);zn=Z[ii,jj]
_,gr=geo(f"select class as k,{P} w from seg where subtype='road' and class in('motorway','trunk','primary','secondary','tertiary')")
mr=np.zeros(((Z1-Z0)//12,(X1-X0)//12),bool);p=shapely.get_coordinates(shapely.segmentize(gr,6));i=((p[:,1]-Z0)//12).astype(int);j=((p[:,0]-X0)//12).astype(int);q=(i>=0)&(j>=0)&(i<mr.shape[0])&(j<mr.shape[1]);mr[i[q],j[q]]=1
dr=nd.distance_transform_edt(~mr)*12;db=dr[np.clip(((cen[:,1]-Z0)//12).astype(int),0,mr.shape[0]-1),np.clip(((cen[:,0]-X0)//12).astype(int),0,mr.shape[1]-1)];L('road dist')
low=np.array([str(s).lower() for s in name]);mos=np.array([k=='mosque' for k in cls])|np.array([bool(re.search('masjid|mosque|مسجد',s)) for s in low]);apt=np.array([k=='apartments' for k in cls])
st=np.full(N,9);fr=2+(u1<.35)*1. # house
main=db<34
inf=(zn==2)|(zn==3);dense=D[ii,jj]
st[inf]=0;fr[inf]=np.where(u1<.42,1,np.where(u1<.88,2,3))[inf];fr[inf&(ar<22)]=1;fr[inf&main]+=1
st[zn==4]=1;fr[zn==4]=(3+np.floor(u1*3.6))[zn==4];st[zn==5]=np.where(u2<.7,2,3)[zn==5];fr[zn==5]=(2+np.floor(u1*3.2))[zn==5]
vil=(zn==7);st[vil]=5;fr[vil]=np.where(u1<.7,2,3)[vil];big=(ar>np.where(zn==7,1000,np.where(np.isin(zn,[4,5]),380,520)))&(zn!=8)&~inf&(zn!=6);st[big&(rq>.55)]=3;fr[big]=(4+np.floor(u1*3.5))[big];coastal=(CZ[ii,jj]>5200)&(CX[ii,jj]<3500)
st[big&coastal]=6;fr[big&coastal]=(6+np.floor(u1*9))[big&coastal];mid=main&(db<22)&~inf&np.isin(zn,[1,0])&(ar>110)&(ar<=420);st[mid]=np.where(u2<.6,1,3)[mid];fr[mid]=(3+np.floor(u1*2.5))[mid]
cb=zn==6;st[cb]=np.where(ar>380,4,np.where(u2<.6,2,1))[cb];fr[cb]=np.where(ar>380,7+np.floor(u1*u1*12),3+np.floor(u1*3))[cb]
ind=zn==8;st[ind]=np.where(ar>180,7,0)[ind];fr[ind]=np.where(ar>900,3,np.where(ar>180,2,1))[ind]
tag=fl>0;gen=np.array([k=='house' for k in cls])&(fl==2);use=tag&~gen;fr[use]=np.minimum(fl[use],26);hi=use&(fl>=9);st[hi]=np.where(coastal[hi],6,4);md=use&(fl>=4)&(fl<9)&np.isin(st,[0,5,9]);st[md]=3;st[apt]=np.where(coastal,6,3)[apt];fr[apt&~use]=(4+np.floor(u1*3))[apt&~use]
st[mos&(ar>70)]=8;fr[mos&(ar>70)]=2;fr=np.clip(fr,1,26);L('styles',np.bincount(st),'floors',np.percentile(fr,[10,50,90,99]))
ok=ins&~((zn==15)&(u1<2)&(ar<40)&False)
# irregular ones -> several rectangles on a 4 m grid in their own frame
irr,wk=pickle.load(open('irr.pkl','rb'));ex=[];drop=np.zeros(N,bool);ig=shapely.from_wkb(wk)
for q,gq in zip(irr,ig):
    if not ins[q]:continue
    ca,sa=np.cos(yaw[q]),np.sin(yaw[q]);wx,dz=W[q],Dp[q];s=max(3.2,np.sqrt(wx*dz/140));nx=max(1,round(wx/s));nz=max(1,round(dz/s));lx=(np.arange(nx)+.5)*wx/nx-wx/2;lz=(np.arange(nz)+.5)*dz/nz-dz/2;A,B=np.meshgrid(lx,lz);pxx=cen[q,0]+A*ca+B*sa;pz=cen[q,1]-A*sa+B*ca
    m=shapely.contains_xy(gq,pxx.ravel(),pz.ravel()).reshape(nz,nx);k=0
    if m.sum()<2:continue
    drop[q]=1
    while m.any() and k<7:
        best=(0,)
        for i0 in range(nz):
            run=np.ones(nx,bool)
            for i1 in range(i0,nz):
                run&=m[i1]
                if not run.any():break
                z=np.flatnonzero(np.diff(np.r_[0,run.astype(int),0]));ln=z[1::2]-z[::2];e=ln.argmax();v=ln[e]*(i1-i0+1)
                if v>best[0]:best=(v,i0,i1,z[2*e],z[2*e+1])
        v,i0,i1,j0,j1=best
        if k and v<2:break
        m[i0:i1+1,j0:j1]=0;k+=1;ww=(j1-j0)*wx/nx;dd=(i1-i0+1)*dz/nz;a0=(j0+j1)/2*wx/nx-wx/2;b0=(i0+i1+1)/2*dz/nz-dz/2;ex.append((cen[q,0]+a0*ca+b0*sa,cen[q,1]-a0*sa+b0*ca,ww,dd,yaw[q],st[q] if st[q]!=8 or k==1 else 9,fr[q]))
ex=np.array(ex);L('irregular',len(irr),'->',len(ex))
sc=np.sqrt(np.clip(rq,.55,1));sel=ins&~drop;BX=np.r_[cen[sel,0],ex[:,0]];BZ=np.r_[cen[sel,1],ex[:,1]];BW=np.r_[(W*sc)[sel],ex[:,2]];BD=np.r_[(Dp*sc)[sel],ex[:,3]];BY=np.r_[yaw[sel],ex[:,4]];BS=np.r_[st[sel],ex[:,5]].astype(int);BF=np.r_[fr[sel],ex[:,6]].astype(int)
# ---- landmarks: clear their plots. yaw turns the model's front (+z)
def fit(la,lo,rad=90):
    x,z=xz(la,lo);q=np.flatnonzero((np.hypot(cen[:,0]-x,cen[:,1]-z)<rad));q=q[np.argmax(ar[q])] if len(q) else None
    return (x,z) if q is None else (cen[q,0],cen[q,1],W[q],Dp[q],yaw[q],ar[q])
for nm,a,o in[('mazar',24.87542,67.04108),('empress',24.8623,67.0281),('frere',24.84738,67.03292),('tower',24.84893,66.99737),('plaza',24.84989,67.0055),('mohatta',24.81427,67.03266),('tooba',24.84329,67.05414),('stadium',24.89604,67.08143)]:print('  ',nm,[round(float(v),2) for v in xz(a,o)],[round(float(v),2) for v in fit(a,o)])
np.savez('bl.npz',BX=BX,BZ=BZ,BW=BW,BD=BD,BY=BY,BS=BS,BF=BF,Z=Z,sv=sv,est=est,D=D,G=G);L('done',len(BX))
