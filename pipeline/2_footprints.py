# stage 1: footprints -> rectangles, rasters, and the informal-settlement model
import duckdb,numpy as np,shapely,shapefile,time,pickle
from pyproj import Transformer
from scipy import ndimage as nd
from skimage.draw import polygon as pg
t0=time.time();L=lambda *a:print(round(time.time()-t0),*a,flush=True)
c=duckdb.connect('ov.db',read_only=True);c.execute('LOAD spatial')
T=Transformer.from_crs(4326,32642,always_xy=True);OX,OY=T.transform(67.04108,24.87542)
P="ST_AsWKB(ST_Transform(geometry,'EPSG:4326','EPSG:32642',always_xy:=true))"
def geo(q): 
    r=c.execute(q).fetchnumpy();g=shapely.from_wkb(np.array([bytes(b) for b in r['w']],dtype=object));g=shapely.transform(g,lambda a:np.c_[a[:,0]-OX,-(a[:,1]-OY)]);return r,g
X0,X1,Z0,Z1=-7*3072,8*3072,-7*3072,5*3072
r,g=geo(f"select name,class,height,num_floors,{P} w from bld");L('load',len(g))
ar=shapely.area(g);ok=ar>11;g=g[ok];ar=ar[ok];S=lambda k,d:np.array([d if v is None or v is np.ma.masked else v for v in np.asarray(r[k],dtype=object)],dtype=object)[ok]
name,cls=S('name',''),S('class','');fl=np.ma.filled(np.ma.asarray(r['num_floors']).astype(float),0)[ok];ht=np.ma.filled(np.ma.asarray(r['height']).astype(float),0)[ok];fl=np.nan_to_num(fl);ht=np.nan_to_num(ht);fl=np.where((fl==0)&(ht>3),np.round(ht/3.4),fl)
e=shapely.oriented_envelope(g);co,ix=shapely.get_coordinates(e,return_index=True);cnt=np.bincount(ix,minlength=len(g));bad=cnt!=5;L('env',bad.sum())
keep=~bad;g=g[keep];ar=ar[keep];name=name[keep];cls=cls[keep];fl=fl[keep];co=co[keep[ix]].reshape(-1,5,2)
a=co[:,1]-co[:,0];b=co[:,2]-co[:,1];w=np.hypot(*a.T);d=np.hypot(*b.T);cen=co[:,:4].mean(1);yaw=np.arctan2(-a[:,1],a[:,0])%np.pi;rq=ar/np.maximum(w*d,1)
L('rect',np.percentile(rq,[1,5,20,50]),(rq<.8).mean(),((rq<.8)&(ar>150)).sum())
np.savez('b.npz',ar=ar,w=w,d=d,cen=cen,yaw=yaw,rq=rq,fl=fl);pickle.dump((name,cls),open('bn.pkl','wb'));
irr=np.where((rq<.8)&(ar>150))[0];pickle.dump((irr,shapely.to_wkb(g[irr])),open('irr.pkl','wb'))
# rasters at 12 m
R=12;H,W=(Z1-Z0)//R,(X1-X0)//R
def ras(gs,val=None,out=None):
    out=np.zeros((H,W),np.uint8) if out is None else out
    for i,q in enumerate(gs):
        for p in shapely.get_parts(q):
            if p.geom_type!='Polygon':continue
            q2=np.asarray(p.exterior.coords);rr,cc=pg((q2[:,1]-Z0)/R-.5,(q2[:,0]-X0)/R-.5,(H,W));h=[(rr,cc)]
            if len(p.interiors):
                m=np.zeros((H,W),bool);m[rr,cc]=1
                for it in p.interiors:
                    q3=np.asarray(it.coords);r3,c3=pg((q3[:,1]-Z0)/R-.5,(q3[:,0]-X0)/R-.5,(H,W));m[r3,c3]=0
                rr,cc=np.where(m)
            out[rr,cc]=val[i] if val is not None else 1
    return out
M={}
q,gw=geo(f"select name,subtype,class,{P} w from water where subtype='ocean'");M['sea']=ras(gw);L('sea',M['sea'].mean())
box=shapely.box(X0,Z0,X1,Z1)
_,gb=geo(f"select {P} w from land where class='beach' or name ilike '%seaview%'");M['beach']=ras(gb)
_,gm=geo(f"select {P} w from land where subtype='wetland' or class in ('wood','forest')");M['wood']=ras(gm)
for k,wh in dict(ind="subtype='developed' and class in('industrial','works')",com="class in('commercial','retail')",park="subtype in('park','horticulture','golf') or class in('recreation_ground','pitch','grass','playground')",cem="subtype='cemetery'",mil="subtype='military'",edu="subtype in('education','medical')",res="subtype='residential'").items():
    _,gg=geo(f"select {P} w from land_use where {wh}");M[k]=ras(gg);L(k,len(gg),round(M[k].mean(),4))
_,wt=geo(f"select {P} w from water where subtype not in('ocean')");M['wat']=ras([q for q in wt if q.geom_type.endswith('Polygon')])
def shp(f):
    s=shapefile.Reader(f);G=[]
    for q in s.shapes():
        z=shapely.geometry.shape(q.__geo_interface__);G.append(shapely.transform(z,lambda a:np.c_[a[:,0]-OX,-(a[:,1]-OY)]))
    return G
s17=shp('inf17/EO4SD_KARACHI_INFORMAL_2017.shp');s05=shp('inf05/EO4SD_KARACHI_INFORMAL_2005.shp')
M['inf17']=ras(s17);M['inf05']=ras(s05);hull=shapely.concave_hull(shapely.unary_union([shapely.buffer(q,1) for q in s17+s05]),ratio=.25).buffer(250);M['aoi']=ras([hull])
L('survey km2 2005',M['inf05'].sum()*R*R/1e6,'2017',M['inf17'].sum()*R*R/1e6,'aoi',hull.area/1e6)
pickle.dump((s17,s05),open('shp.pkl','wb'))
# features on 48 m cells
F=48;h,w2=H//4,W//4;ci=((cen[:,1]-Z0)//F).astype(int);cj=((cen[:,0]-X0)//F).astype(int);k=ci*w2+cj;ins=(cen[:,0]>=X0)&(cen[:,0]<X1)&(cen[:,1]>=Z0)&(cen[:,1]<Z1);k=k[ins]
bc=lambda v:np.bincount(k,weights=v[ins],minlength=h*w2).reshape(h,w2)
n=bc(np.ones(len(ar)));A=bc(ar);la=bc(np.log(ar));la2=bc(np.log(ar)**2);sm=bc((ar<60).astype(float));mid=bc(((ar>=60)&(ar<140)).astype(float));bg=bc((ar>220).astype(float));cx=bc(np.cos(4*yaw)*np.sqrt(ar));sx=bc(np.sin(4*yaw)*np.sqrt(ar));sq=bc(np.sqrt(ar))
_,gr=geo(f"select class as name,{P} w from seg where subtype='road'");rc=np.asarray(_['name'],dtype=object)
def lines(sel,H2,W2,res):
    o=np.zeros((H2,W2),np.float32);q=shapely.segmentize(gr[sel],12);p=shapely.get_coordinates(q);i=((p[:,1]-Z0)//res).astype(int);j=((p[:,0]-X0)//res).astype(int);m=(i>=0)&(j>=0)&(i<H2)&(j<W2);np.add.at(o,(i[m],j[m]),1);return o
maj=lines(np.isin(rc,['motorway','trunk','primary','secondary']),h,w2,F);loc=lines(~np.isin(rc,['motorway','trunk','primary','secondary','footway','path','steps']),h,w2,F)
fe=[]
dn=lambda m:M[m].reshape(h,4,w2,4).mean((1,3))
for rad in(1,3,6,12):
    u=lambda v:nd.uniform_filter(v.astype(np.float64),2*rad+1,mode='constant')
    N=u(n)+1e-6;fe+=[N,u(A),u(la)/N,np.sqrt(np.maximum(0,u(la2)/N-(u(la)/N)**2)),u(sm)/N,u(mid)/N,u(bg)/N,np.hypot(u(cx),u(sx))/(u(sq)+1e-6),u(loc),u(maj)]
fe+=[nd.distance_transform_edt(M[m].reshape(h,4,w2,4).max((1,3))==0)*F for m in('sea','wat')]+[nd.uniform_filter(dn(m),7) for m in('ind','cem','park','edu')]
Xf=np.stack(fe,-1).astype(np.float32);y=dn('inf17')>.4;aoi=dn('aoi')>.5;bu=nd.uniform_filter(n,3)>.35
from sklearn.ensemble import HistGradientBoostingClassifier as HG
from sklearn.metrics import roc_auc_score,precision_score,recall_score
tr=aoi&bu;ii,jj=np.where(tr);grp=(ii//32)*1000+(jj//32);ug=np.unique(grp);rng=np.random.default_rng(1);rng.shuffle(ug);pr=np.zeros(len(ii))
for f in range(5):
    te=np.isin(grp,ug[f::5]);m=HG(max_iter=160,learning_rate=.06,max_leaf_nodes=15,l2_regularization=5,min_samples_leaf=60).fit(Xf[ii[~te],jj[~te]],y[ii[~te],jj[~te]]);pr[te]=m.predict_proba(Xf[ii[te],jj[te]])[:,1]
yy=y[ii,jj];th=max(np.arange(.2,.7,.02),key=lambda t:2*precision_score(yy,pr>t)*recall_score(yy,pr>t)/(precision_score(yy,pr>t)+recall_score(yy,pr>t)))
L('cells',len(yy),'share',yy.mean(),'AUC',roc_auc_score(yy,pr),'th',th,'prec',precision_score(yy,pr>th),'rec',recall_score(yy,pr>th),'acc',((pr>th)==yy).mean())
m=HG(max_iter=160,learning_rate=.06,max_leaf_nodes=15,l2_regularization=5,min_samples_leaf=60).fit(Xf[ii,jj],yy);pa=m.predict_proba(Xf.reshape(-1,Xf.shape[-1]))[:,1].reshape(h,w2);pa=nd.gaussian_filter(pa,1)
est=(pa>th)&bu&~aoi;est=nd.binary_opening(est,np.ones((2,2)));L('est km2',est.sum()*F*F/1e6)
np.savez('r.npz',est=est,pa=pa,aoi=aoi,y=y,n=n,A=A,bg=bg,sm=sm,**{'M_'+k:v for k,v in M.items()},OX=OX,OY=OY)
def chk(nm,la,lo):
    x,yv=T.transform(lo,la);i=int((-(yv-OY)-Z0)//F);j=int((x-OX-X0)//F);s=np.s_[i-5:i+6,j-5:j+6];print('  ',nm,'aoi' if aoi[i,j] else 'est','inf %.2f'%((y[s] if aoi[i,j] else est[s]).mean()),'p %.2f'%pa[s].mean(),'n/ha %.0f'%(n[s].mean()/.2304))
for q in(('Machar',24.8650,66.9745),('Lyari',24.8685,66.9948),('OrangiS4',24.9329,66.9988),('OrangiS11',24.9414,66.9951),('Orangi15C',24.9513,66.9978),('Baldia',24.9217,66.9548),('ShireenJ',24.8174,66.9958),('Rehri',24.8159,67.2281),('IbHyderi',24.7937,67.1434),('Moach',24.93,66.946),('AzamB',24.8475,67.074),('Chanesar',24.85,67.0605),('Ittehad',24.9746,66.9535),('Qasba',24.9401,67.0208),('Sohrab',24.9505,67.0897),('Essa',24.9041,67.0651),('Bhittai',24.8127,67.108),('Islamia',24.9523,67.0323),('SherShah',24.8843,66.9868),('DHA6',24.797,67.0616),('PECHS2',24.8703,67.0554),('Nazimabad3',24.9155,67.0274),('NNaz',24.94,67.044),('Gulshan',24.92,67.095),('FB',24.9287,67.0682),('Johar',24.9218,67.1328),('NewKhi',24.9845,67.0692),('Saadi',24.9683,67.1721),('Hijrat',24.8366,67.0234),('Korangi',24.827,67.1292)):chk(*q)
L('done')
