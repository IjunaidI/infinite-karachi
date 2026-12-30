import duckdb,numpy as np,shapely,time,json,gzip,base64,os,struct,collections,re,shutil
from pyproj import Transformer
from scipy import ndimage as nd
from PIL import Image,ImageDraw
t0=time.time();L=lambda *a:print(round(time.time()-t0),*a,flush=True)
r=np.load('r.npz');OX,OY=float(r['OX']),float(r['OY']);X0,X1,Z0,Z1=-7*3072,8*3072,-7*3072,5*3072;TS=3072;F=48
T=Transformer.from_crs(4326,32642,always_xy=True)
def xz(la,lo):x,y=T.transform(lo,la);return x-OX,-(y-OY)
c=duckdb.connect('ov.db',read_only=True);c.execute('LOAD spatial');P="ST_AsWKB(ST_Transform(geometry,'EPSG:4326','EPSG:32642',always_xy:=true))"
def geo(q):
    R=c.execute(q).fetchnumpy();g=shapely.from_wkb(np.array([bytes(z) for z in R['w']],dtype=object));return R,shapely.transform(g,lambda a:np.c_[a[:,0]-OX,-(a[:,1]-OY)])
B=dict(np.load('bl.npz'));Z=B['Z'];b=np.load('b.npz')
AR=re.compile('[\u0600-\u06ff]');s=lambda v:None if v is None or v is np.ma.masked else str(v).replace('\u202c','').replace('\u200e','').strip()
# ---- coast: signed distance, 20 m a pixel. positive in the sea
_,go=geo(f"select {P} w from water where subtype='ocean'");Rz=24;CW,CH=(X1-X0+6144)//Rz,(Z1-Z0+6144)//Rz;cx0,cz0=X0-3072,Z0-3072;SS=2
im=Image.new('L',(CW*SS,CH*SS));dw=ImageDraw.Draw(im);to=lambda q:[((x-cx0)/Rz*SS,(z-cz0)/Rz*SS) for x,z in q]
for g in go:
    for p in shapely.get_parts(shapely.clip_by_rect(g,cx0-500,cz0-500,cx0+CW*Rz+500,cz0+CH*Rz+500)):
        if p.geom_type!='Polygon':continue
        dw.polygon(to(p.exterior.coords),fill=255)
        for it in p.interiors:dw.polygon(to(it.coords),fill=0)
m=np.asarray(im)>127;sd=(nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))*Rz/SS;sd=nd.gaussian_filter(sd,1.2)[::SS,::SS];sd=sd[:CH,:CW]
_,gb=geo(f"select {P} w from land where class='beach'");im=Image.new('L',(CW,CH));dw=ImageDraw.Draw(im)
for g in gb:
    for p in shapely.get_parts(g):
        if p.geom_type=='Polygon':dw.polygon([((x-cx0)/Rz,(z-cz0)/Rz) for x,z in p.exterior.coords],fill=255,outline=255)
be=nd.gaussian_filter(nd.binary_dilation(np.asarray(im)>0,iterations=9).astype(float),4)
os.makedirs('../map',exist_ok=True);Image.fromarray(np.stack([np.clip(128+sd/3,0,255),be*255,np.zeros_like(be)],-1).astype(np.uint8)).save('../map/coast.png',optimize=True);L('coast',CW,CH,os.path.getsize('../map/coast.png'))
sdf=lambda x,z:float(nd.map_coordinates(sd,[[(z-cz0)/Rz-.5],[(x-cx0)/Rz-.5]],order=1)[0])
def shore(la,lo,inland,rad=700):
    x,z=xz(la,lo);best=None
    for dx in range(-rad,rad+1,12):
        for dz in range(-rad,rad+1,12):
            v=sdf(x+dx,z+dz)
            if abs(v+inland)<8:
                q=dx*dx+dz*dz
                if best is None or q<best[0]:best=(q,x+dx,z+dz)
    _,x,z=best;gx=sdf(x+30,z)-sdf(x-30,z);gz=sdf(x,z+30)-sdf(x,z-30);return x,z,float(np.arctan2(gx,gz))
cen=b['cen'];ar=b['ar']
def big(la,lo,rad):
    x,z=xz(la,lo);q=np.flatnonzero(np.hypot(cen[:,0]-x,cen[:,1]-z)<rad);q=q[np.argsort(-ar[q])[:4]];return[(round(cen[k,0]),round(cen[k,1]),round(b['w'][k]),round(b['d'][k]),round(float(b['yaw'][k]),2)) for k in q]
print('empress',xz(24.8621,67.02949),big(24.8621,67.02949,70));print('tower',big(24.84893,66.99737,25));print('plaza',big(24.84989,67.0055,20))
A=lambda la,lo:tuple(map(float,xz(la,lo)));LM={}
LM['mazar']=(0,0,.11,1,112,112);ex,ez=A(24.8621,67.02949);eb=big(24.8621,67.02949,70)[0];LM['empress']=(eb[0],eb[1],eb[4] if abs(eb[4])<1.571 else eb[4]-3.1416,.82,46,30)
LM['frere']=(-874,3084,-1.10,1,34,34);x,z=A(24.84893,66.99737);LM['tower']=(x,z,.43,1,11,11);x,z=A(24.84989,67.0055);LM['plaza']=(x,z,.1,.82,24,24);LM['mohatta']=(-965,6826,.34,.95,34,30);LM['tooba']=(1269,3578,.0,1.02,44,48);LM['stadium']=(4096,-2229,1.0,1.6,122,122)
x,z=A(24.8337,67.0336);LM['talwar']=(x,z,0,.8,15,15);px,pz,py=shore(24.83827,66.97704,58);LM['port']=(px,pz,py,1,68,60);wx,wz,wy=shore(24.7925,67.0400,46);LM['wheel']=(wx,wz,wy,1,14,14);x,z=A(24.7934,66.9779);LM['manora']=(x,z,0,1,18,18)
print({k:[round(q,2) for q in v] for k,v in LM.items()},'manora sd',sdf(*LM['manora'][:2]))
keep=np.ones(len(B['BX']),bool)
for k,(x,z,y,sc,hw,hd) in LM.items():
    dx,dz=B['BX']-x,B['BZ']-z;u=dx*np.cos(y)-dz*np.sin(y);v=dx*np.sin(y)+dz*np.cos(y);m=(np.abs(u)<hw+4)&(np.abs(v)<hd+4);keep&=~m
L('cleared',(~keep).sum())
# ---- names per 48 m cell: smallest polygon wins, then nearest point, then town
R,gn=geo(f"select name,en,ur,subtype,{P} w from diva2 where subtype in('neighborhood','macrohood','microhood','locality')");names=[];ni={}
def nid(en,ur):
    k=(en,ur)
    if k not in ni:ni[k]=len(names);names.append([en,ur])
    return ni[k]
h,w=Z.shape;NM=np.full((h,w),-1,int);a=shapely.area(gn);PE=np.full((h,w),-1,int)
def draw(g):
    im=Image.new('L',(w,h));d=ImageDraw.Draw(im)
    for p in shapely.get_parts(g):
        if p.geom_type=='Polygon':d.polygon([((x-X0)/F-.5,(z-Z0)/F-.5) for x,z in p.exterior.coords],fill=1,outline=1)
    return np.asarray(im)>0
for i in np.argsort(-a):
    if a[i]>45e6:continue
    n,e,u=s(R['name'][i]),s(R['en'][i]),s(R['ur'][i])
    if not n:continue
    en=e or (None if AR.search(n) else n);ur=u or (n if AR.search(n) else None);q=draw(gn[i]);NM[q]=nid(en,ur)
    if en:PE[q]=nid(en,None)
R2,gp=geo(f"select name,ur,{P} w from div where subtype in('neighborhood','macrohood','microhood') and name is not null");pt=shapely.get_coordinates(gp);best=np.full((h,w),1e9);who=np.full((h,w),-1);gy,gx=np.mgrid[0:h,0:w];cx,cz=X0+(gx+.5)*F,Z0+(gy+.5)*F
pol=np.zeros((h,w),bool)
for i in np.flatnonzero(a<2.5e6):pol|=draw(gn[i])
for i,(x,z) in enumerate(pt):
    i0,i1,j0,j1=[int(v) for v in((z-650-Z0)//F,(z+650-Z0)//F+1,(x-650-X0)//F,(x+650-X0)//F+1)];i0,j0=max(i0,0),max(j0,0)
    if i1<=0 or j1<=0:continue
    q=np.hypot(cx[i0:i1,j0:j1]-x,cz[i0:i1,j0:j1]-z);t=q<np.minimum(best[i0:i1,j0:j1],650);best[i0:i1,j0:j1][t]=q[t];who[i0:i1,j0:j1][t]=i
for i in np.unique(who[who>=0]):
    n=s(R2['name'][i]);u=s(R2['ur'][i]);q=(who==i)&~pol;NM[q]=nid(None if AR.search(n) else n,u or(n if AR.search(n) else None))
for i in range(h):
    for j in range(w):
        v=NM[i,j]
        if v>=0 and names[v][0] is None and PE[i,j]>=0:NM[i,j]=nid(names[PE[i,j]][0],names[v][1])
L('names',len(names),'cells unnamed on land',((NM<0)&(Z!=15)&(Z!=0)).mean())
# ---- polygons
PO=[]
for t,q in((1,"select %s w from water where subtype not in('ocean','physical') and ST_GeometryType(geometry)::varchar like '%%POLYGON'"),(2,"select %s w from land_use where subtype in('park','horticulture','golf') or class in('recreation_ground','pitch','grass','playground')"),(3,"select %s w from land where class in('wood','forest','scrub','grassland') or subtype='wetland'"),(4,"select %s w from land_use where subtype='cemetery'"),(5,"select %s w from land where class in('sand')"),(6,"select %s w from land_use where class in('industrial','works')")):
    _,g=geo(q%P);g=shapely.make_valid(g);g=shapely.simplify(g,1.2);PO.append((t,g));L('poly',t,len(g))
_,gl=geo(f"select {P} w from water where ST_GeometryType(geometry)::varchar like '%LINE%' and class in('drain','canal','stream','river')");dl=shapely.buffer(shapely.simplify(gl,1.5),3.2,quad_segs=1);PO.append((1,shapely.make_valid(dl)))
# ---- roads
CL={'motorway':0,'trunk':1,'primary':2,'secondary':3,'tertiary':4,'residential':5,'unclassified':5,'living_street':5,'service':6,'footway':7,'path':7,'steps':7,'track':7,'pedestrian':7,'unknown':5,'cycleway':7,'bridleway':7}
R,g=geo(f"select name,class,subclass,subtype,to_json(access_restrictions) as ac,{P} w from seg");S=[];rn=[];rni={}
for i in range(len(g)):
    k=R['class'][i];sb=s(R['subtype'][i]);cl=8 if sb=='rail' else CL.get(s(k),5);nm=s(R['name'][i]);ac=s(R['ac'][i]);ow=0
    if ac and 'denied' in ac:
        try:
            for q in json.loads(ac):
                hd=(q.get('when') or {}).get('heading')
                if q.get('access_type')=='denied' and hd and not (q['when'].get('mode')) and not (q['when'].get('vehicle')):ow=1 if hd=='backward' else -1
        except Exception:pass
    p=shapely.get_coordinates(g[i])
    if ow<0:p=p[::-1];ow=1
    lk=1 if s(R['subclass'][i])=='link' else 0
    if nm and cl>4 and AR.search(nm):nm=None
    if nm and nm not in rni:rni[nm]=len(rn);rn.append(nm)
    S.append([cl,ow,lk,rni[nm] if nm else -1,p])
L('segments',len(S))
# join pieces of the same street end to end
ch=[];byk=collections.defaultdict(list)
for q in S:(byk[tuple(q[:4])].append(q[4]) if q[0]<=4 else ch.append(q))
K=lambda p:(round(float(p[0]),1),round(float(p[1]),1))
for k,ps in byk.items():
    e=collections.defaultdict(list)
    for i,p in enumerate(ps):e[K(p[0])].append((i,0));e[K(p[-1])].append((i,1))
    used=[0]*len(ps)
    for i in range(len(ps)):
        if used[i]:continue
        used[i]=1;cur=ps[i]
        for side in(1,0):
            while True:
                pt=cur[-1] if side else cur[0];cand=[(j,t) for j,t in e[K(pt)] if not used[j] and (not k[1] or t==(0 if side else 1))]
                if not cand:break
                d0=(cur[-1]-cur[-2]) if side else (cur[0]-cur[1]);d0=d0/(np.hypot(*d0)+1e-9);bj=None
                for j,t in cand:
                    q=ps[j] if t==0 else ps[j][::-1];d1=q[1]-q[0];d1=d1/(np.hypot(*d1)+1e-9);v=d0@d1
                    if v>.55 and(bj is None or v>bj[0]):bj=(v,j,q)
                if bj is None:break
                used[bj[1]]=1;q=bj[2];cur=np.vstack([cur,q[1:]]) if side else np.vstack([q[::-1],cur[1:]])
        ch.append([*k,cur])
L('chains',len(ch));tr=collections.defaultdict(list)
for ci,(cl,ow,lk,nm,p) in enumerate(ch):
    p=shapely.get_coordinates(shapely.simplify(shapely.linestrings(p),.6 if cl<8 else 1.5))
    if cl<=4:p=shapely.get_coordinates(shapely.segmentize(shapely.linestrings(p),70))
    if len(p)<2:continue
    d=np.hypot(*np.diff(p,axis=0).T);s0=np.r_[0,np.cumsum(d)];tot=s0[-1];lo=np.minimum(p[:-1],p[1:])-26;hi=np.maximum(p[:-1],p[1:])+26;a0=np.floor((lo-[0,0])/TS).astype(int);a1=np.floor(hi/TS).astype(int)
    for tx in range(a0[:,0].min(),a1[:,0].max()+1):
        for tz in range(a0[:,1].min(),a1[:,1].max()+1):
            m=(a0[:,0]<=tx)&(a1[:,0]>=tx)&(a0[:,1]<=tz)&(a1[:,1]>=tz)
            if not m.any():continue
            z=np.flatnonzero(np.diff(np.r_[0,m.astype(int),0]))
            for i0,i1 in zip(z[::2],z[1::2]):tr[tx,tz].append((cl|ow<<4|lk<<5,nm,ci,s0[i0],tot,p[i0:i1+1]))
L('tiled roads',len(tr))
# ---- write tiles
st=B['BS'];fl=B['BF'];FE=[*range(1,13)];fe=lambda v:np.where(v<=12,v,np.where(v<=16,13,np.where(v<=20,14,15)))
en=lambda v:np.where(v<40,np.round(v/.25),160+np.round((np.minimum(v,230)-40)/2)).astype(np.uint8)
mrg=16;tot=0;idx=[];shutil.rmtree('../map/t',ignore_errors=True);os.makedirs('../map/t')
BX,BZ=B['BX'],B['BZ'];tx0=np.floor((BX)/TS).astype(int);tz0=np.floor(BZ/TS).astype(int)
for tz in range(-7,5):
    for tx in range(-7,8):
        x0,z0=tx*TS,tz*TS;m=keep&(BX>=x0-mrg)&(BX<x0+TS+mrg)&(BZ>=z0-mrg)&(BZ<z0+TS+mrg);i=np.flatnonzero(m);i=i[np.lexsort(((BX[i]-x0)//192,(BZ[i]-z0)//192))]
        i0,j0=(z0-Z0)//F,(x0-X0)//F;zz=Z[i0:i0+64,j0:j0+64];rds=tr.get((tx,tz),[])
        if not len(i) and not rds and (zz==15).all():continue
        rec=np.zeros((len(i),8),np.uint8);ux=np.clip(np.round((BX[i]-x0+mrg)*16),0,65535).astype(np.uint16);uz=np.clip(np.round((BZ[i]-z0+mrg)*16),0,65535).astype(np.uint16)
        rec[:,0]=ux&255;rec[:,1]=ux>>8;rec[:,2]=uz&255;rec[:,3]=uz>>8;rec[:,4]=en(B['BW'][i]);rec[:,5]=en(B['BD'][i]);rec[:,6]=np.round((B['BY'][i]%np.pi)/np.pi*256).astype(int)&255;rec[:,7]=(st[i]<<4)|fe(fl[i])
        loc={};ln=[];ri=[];pts=[]
        for (cl,nm,ci,s0,tt,p) in rds:
            if nm>=0 and nm not in loc:loc[nm]=len(ln);ln.append(rn[nm])
            ri+=[cl,loc.get(nm,-1),len(p),ci%30000,int(s0)&0x7fff,int(s0)>>15,min(32767,int(tt))];q=np.round((p-[x0,z0])*4).clip(-32000,32000).astype(np.int16);pts.append(q.ravel())
        polys=[];bx=shapely.box(x0-20,z0-20,x0+TS+20,z0+TS+20)
        for t,g2 in PO:
            for q in shapely.get_parts(shapely.clip_by_rect(g2[shapely.intersects(g2,bx)],x0-20,z0-20,x0+TS+20,z0+TS+20)):
                for p in shapely.get_parts(q):
                    if p.geom_type=='Polygon' and p.area>25:polys.append([t,*[np.round((np.asarray(rg.coords)-[x0,z0])*2).astype(int).ravel().tolist() for rg in[p.exterior,*p.interiors]]])
        nn=NM[i0:i0+64,j0:j0+64];un=[int(v) for v in np.unique(nn) if v>=0];mp={v:k for k,v in enumerate(un)};ng=np.vectorize(lambda v:mp.get(int(v),255))(nn).astype(np.uint8)
        hd=json.dumps({'names':[names[v] for v in un],'roads':ln,'polys':polys},separators=(',',':'),ensure_ascii=False).encode();hd+=b' '*((-len(hd))%4)
        RI=np.array(ri,np.int16).tobytes();PT=(np.concatenate(pts).tobytes() if pts else b'');raw=struct.pack('<5I',len(hd),len(i),len(ri)//7,len(PT)//2,0)+hd+rec.tobytes()+RI+PT+zz.tobytes()+ng.tobytes()
        o=json.dumps([base64.b64encode(gzip.compress(raw,9)).decode()]);open(f'../map/t/{tx}_{tz}.json','w').write(o);tot+=len(o);idx.append([f'{tx}_{tz}',len(o)])
L('tiles',len(idx),'MB',tot/1e6,'max',max(idx,key=lambda q:q[1]));json.dump({'lm':LM,'tiles':[q[0] for q in idx],'coast':[cx0,cz0,CW*Rz,CH*Rz]},open('meta.json','w'))
# ---- overview picture, 20 m a pixel
sc=20;ov=Image.new('RGB',((X1-X0)//sc,(Z1-Z0)//sc),'#d8c7a0');d=ImageDraw.Draw(ov);pal={0:'#dccba6',1:'#e3d3b0',2:'#d2553a',3:'#e08a52',4:'#d9b06c',5:'#d6bd86',6:'#a7b6bd',7:'#c9cf9f',8:'#b5b3ad',9:'#9dbb72',10:'#b9c39a',11:'#cfc6b2',12:'#8fae78',13:'#f0dda6',15:'#1f6f7a'}
zi=np.zeros((*Z.shape,3),np.uint8)
for k,v in pal.items():zi[Z==k]=[int(v[q:q+2],16) for q in(1,3,5)]
ov=Image.fromarray(zi).resize(ov.size,Image.NEAREST);sea=nd.zoom(sd,Rz/sc,order=1);oz,ox=round((Z0-cz0)/sc),round((X0-cx0)/sc);sea=sea[oz:oz+ov.size[1],ox:ox+ov.size[0]]>0;aa=np.asarray(ov).copy();aa[sea]=[31,111,122];ov=Image.fromarray(aa).resize((ov.size[0]*2,ov.size[1]*2),Image.BILINEAR);d=ImageDraw.Draw(ov)
q=lambda p:[((x-X0)/sc*2,(z-Z0)/sc*2) for x,z in p]
for t,g2 in PO:
    if t==1:
        for p in shapely.get_parts(g2):
            for p in shapely.get_parts(p):
                if p.geom_type=='Polygon' and p.area>4000:d.polygon(q(p.exterior.coords),fill='#3f8d92')
for cls,wd,col in((5,1,'#efe4c8'),(4,2,'#fff6e2'),(3,3,'#ffffff'),(2,4,'#ffffff'),(1,5,'#ffe9ad'),(0,5,'#ffdf8a')):
    for cl,ow,lk,nm,p in ch:
        if cl==cls:d.line(q(p),fill=col,width=wd)
ov=ov.resize((ov.size[0],ov.size[1]),Image.LANCZOS).convert('P',palette=Image.ADAPTIVE,colors=96);ov.save('../map/overview.png',optimize=True);L('overview',ov.size,os.path.getsize('../map/overview.png'))
