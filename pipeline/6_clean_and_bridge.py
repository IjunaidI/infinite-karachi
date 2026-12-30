# stage 3: clean footprints, measure streets, raise bridges, assign ~50 building types, write tiles (format 2)
src=open('5_base_maps.py').read()
exec(src[:src.index('# ---- coast')])
meta=json.load(open('meta.json'));LM=meta['lm']
import shapely.ops
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
def sect(a,b):return src[src.index(a):src.index(b)]
Zb=Z;h,w=Z.shape;fnp=np.load('f.npz');Dn=fnp['D']
BX,BZ,BW,BD,BY,BS,BF=[B[k].copy() for k in('BX','BZ','BW','BD','BY','BS','BF')];BF=BF.astype(int)
def rects(i=None):
    s=slice(None) if i is None else i;x,z,a=BX[s],BZ[s],BY[s];c,n=np.cos(a),np.sin(a);u=np.array([-1,1,1,-1])[:,None]*BW[s]/2;v=np.array([-1,-1,1,1])[:,None]*BD[s]/2
    P=np.stack([x+u*c+v*n,z-u*n+v*c],-1).transpose(1,0,2);return shapely.polygons(P)
keep=np.ones(len(BX),bool)
for k,(x,z,y,sc,hw,hd) in LM.items():
    dx,dz=BX-x,BZ-z;u=dx*np.cos(y)-dz*np.sin(y);v=dx*np.sin(y)+dz*np.cos(y);keep&=~((np.abs(u)<hw+4)&(np.abs(v)<hd+4))
def sub(m):
    global BX,BZ,BW,BD,BY,BS,BF
    BX,BZ,BW,BD,BY,BS,BF=[q[m] for q in(BX,BZ,BW,BD,BY,BS,BF)]
sub(keep);n0=len(BX)
# ---- 1. footprints that sit on top of each other
g=rects();tree=shapely.STRtree(g);i,j=tree.query(g,predicate='intersects');m=i<j;i,j=i[m],j[m];L('touching pairs',len(i));A=BW*BD;I=np.zeros(len(i))
for s_ in range(0,len(i),400000):I[s_:s_+400000]=shapely.area(shapely.intersection(g[i[s_:s_+400000]],g[j[s_:s_+400000]]))
sm=np.where(A[i]<A[j],i,j);fr=I/A[sm];drop=np.zeros(len(BX),bool);drop[sm[fr>.5]]=1;part=(fr>.06)&(fr<=.5)&~drop[i]&~drop[j];ov=np.zeros(len(BX));np.maximum.at(ov,sm[part],fr[part]);sc=np.sqrt(1-ov*.85);BW*=sc;BD*=sc;L('stacked removed',drop.sum(),'shrunk',(ov>0).sum());sub(~drop)
# ---- 2. roads and chains
exec(sect('# ---- names per','# ---- polygons'))
PO=[];exec(sect("for t,q in((1,","_,gl=geo("))
R9,gl=geo(f"select class,{P} w from water where ST_GeometryType(geometry)::varchar like '%LINE%'");wd={'river':6,'canal':5,'stream':4.5,'drain':3.2,'ditch':2};dl=shapely.buffer(shapely.simplify(gl,1.5),np.array([wd.get(str(k),3) for k in R9['class']]),quad_segs=2);PO.append((1,shapely.make_valid(dl)));WL=shapely.STRtree(PO[-1][1]);WP=shapely.STRtree(PO[0][1])
exec(sect('# ---- roads','L(\'chains\''));L('chains',len(ch))
# bridge parts, cut out by linear reference
R,gb=geo(f"select class,subtype,to_json(road_flags) f,{P} w from seg where to_json(road_flags)::varchar like '%is_bridge%'");br=[]
for k in range(len(gb)):
    cl=8 if s(R['subtype'][k])=='rail' else CL.get(s(R['class'][k]),5);ln=shapely.length(gb[k])
    for q in json.loads(R['f'][k]):
        if 'is_bridge' in q['values']:
            a,b_=q['between'] or [0,1];o=shapely.ops.substring(gb[k],a*ln,b_*ln) if ln>1 else None
            if o is not None and o.length>3:br.append((cl,o))

L('bridge parts',len(br),collections.Counter(c for c,_ in br))
allr=[(q[0],shapely.linestrings(q[4])) for q in S if q[0]<=6 or q[0]==8];rg=np.array([q[1] for q in allr],dtype=object);rcl=np.array([q[0] for q in allr]);rt=shapely.STRtree(rg)
bg=np.array([q[1] for q in br],dtype=object);bt=shapely.STRtree(bg);BH=np.zeros(len(br));foot=[]
for k,(cl,o) in enumerate(br):
    e=[shapely.Point(o.coords[0]),shapely.Point(o.coords[-1])];over=0
    for j in rt.query(o,predicate='intersects'):
        x=shapely.intersection(o,rg[j])
        if x.geom_type.endswith('LineString') or x.is_empty:continue
        if any(min(p.distance(e[0]),p.distance(e[1]))>4 for p in shapely.get_parts(x)):over=min(over or 9,rcl[j]) if rcl[j]<8 else (over or 4)
    if cl==7:
        if over and over<=4 and 10<o.length<120:foot.append(o)
        continue
    if cl>5:continue
    wet=len(WL.query(o,predicate='intersects'))+len(WP.query(o,predicate='intersects'))
    BH[k]=6.4 if over else (2.6 if wet and o.length>90 and cl<=3 else 0) if wet else (6.4 if o.length>70 and cl<=3 else 0)
# where two raised decks cross, the shorter one goes up a level
up=[k for k in np.argsort([-o.length for _,o in br]) if BH[k]>3];done=[]
for k in up:
    for j in bt.query(bg[k],predicate='intersects'):
        if j in done and j!=k and BH[j]>3:
            x=shapely.intersection(bg[k],bg[j]);p=shapely.get_parts(x)[0] if not x.is_empty else None
            if p is not None and p.geom_type=='Point' and min(p.distance(shapely.Point(c)) for c in(bg[k].coords[0],bg[k].coords[-1]))>6 and BH[j]<8:BH[k]=max(BH[k],12.6)
    done.append(k)
L('raised',(BH>3).sum(),'river',((BH>0)&(BH<3)).sum(),'second level',(BH>8).sum(),'footbridges',len(foot),'km',round(sum(o.length for (c,o),q in zip(br,BH) if q>3)/1000,1))
# heights spread down the connected main roads as ramps
DEN=9.;pid={};PX=[];ea=[];eb=[];ew=[];CP=[]
def node(p):
    k=(round(float(p[0]),1),round(float(p[1]),1));v=pid.get(k)
    if v is None:v=pid[k]=len(PX);PX.append(k)
    return v
rb=[(o,q) for (c,o),q in zip(br,BH) if q>0];bx=shapely.unary_union([shapely.buffer(o,330) for o,_ in rb]) if rb else None;shapely.prepare(bx)
main=[k for k,q in enumerate(ch) if q[0]<=5]
for k in main:
    q=ch[k];ls=shapely.linestrings(q[4])
    if not shapely.intersects(bx,ls) or (q[0]==5 and not any(shapely.distance(ls,o)<1 for o,_ in rb)):CP.append(None);continue
    p=shapely.get_coordinates(shapely.segmentize(ls,DEN));ids=[node(v) for v in p];CP.append((p,ids));d=np.hypot(*np.diff(p,axis=0).T);ea+=ids[:-1];eb+=ids[1:];ew+=list(d)
PXa=np.array(PX);src0=np.zeros(len(PX));pt=shapely.points(PXa);ptt=shapely.STRtree(pt)
cls_of=np.full(len(PX),9)
for k,c in zip(main,CP):
    if c:cls_of[c[1]]=np.minimum(cls_of[c[1]],ch[k][0])
for (cl,o),q in zip(br,BH):
    if q>0:
        ii=ptt.query(o,predicate='dwithin',distance=.35);ii=ii[cls_of[ii]==cl];src0[ii]=np.maximum(src0[ii],q)
SL=.075;Hm=14.;n=len(PX);sx=np.flatnonzero(src0>0);W=coo_matrix((np.r_[np.array(ew)*SL+1e-4,Hm-src0[sx]+1e-3],(np.r_[ea,np.full(len(sx),n)],np.r_[eb,sx])),shape=(n+1,n+1)).tocsr();dist=dijkstra(W,directed=False,indices=n,limit=Hm);HP=np.maximum(0,Hm-np.where(np.isfinite(dist),dist,Hm))[:n];L('raised points',(HP>.5).sum())
CY={}
for k,c in zip(main,CP):
    if c is None:continue
    y=HP[c[1]]
    if y.max()<.4:continue
    yy=np.pad(y,2,mode='edge');yy=np.convolve(yy,[.1,.2,.4,.2,.1],'valid');yy[0],yy[-1]=y[0],y[-1];yy[yy<.12]=0;CY[k]=(c[0],yy)
L('raised chains',len(CY))
# ---- 3. street widths: from the real gap between buildings; twin carriageways from each other
DW=[[11,7.4],[9,5.6],[7.4,5.2],[6.2,4.6],[4.6,3.9],[2.7,2.5],[2.1,2],[1,1],[1.9,1.9]]
cw=np.array([(3.1 if q[2] else DW[q[0]][q[1]]) for q in ch]);cl_=np.array([q[0] for q in ch]);g=rects();tree=shapely.STRtree(g);sp=[];so=[]
for k,q in enumerate(ch):
    if 3<=q[0]<=6:
        ls=shapely.linestrings(q[4]);nn=max(1,min(60,int(ls.length//11)));sp.append(shapely.get_coordinates(shapely.line_interpolate_point(ls,(np.arange(nn)+.5)/nn,normalized=True)));so.append(np.full(nn,k))
sp=np.vstack(sp);so=np.concatenate(so);ix,dd=tree.query_nearest(shapely.points(sp),max_distance=14,return_distance=True,all_matches=False);gap=np.full(len(sp),14.);gap[ix[0]]=dd;o=np.lexsort((gap,so));so2,gp2=so[o],gap[o];st=np.searchsorted(so2,np.arange(len(ch)));cn=np.bincount(so,minlength=len(ch));p25=np.where(cn>0,gp2[np.minimum(st+(cn*.3).astype(int),len(gp2)-1)],14)
mid=np.array([shapely.get_coordinates(shapely.line_interpolate_point(shapely.linestrings(q[4]),.5,normalized=True))[0] for q in ch]);zc=Z[np.clip(((mid[:,1]-Z0)//F).astype(int),0,h-1),np.clip(((mid[:,0]-X0)//F).astype(int),0,w-1)];inf=np.isin(zc,[2,3]);ow_=np.array([q[1] for q in ch]);lk_=np.array([q[2] for q in ch])
lo=np.select([(cl_==5)&inf,cl_==5,cl_==6,cl_==4,cl_==3],[1.2,2.3,1.3,2.8,np.where(ow_==1,3.6,4.2)],0.);hi=np.select([(cl_==5)&inf,cl_==5,cl_==6,cl_==4,cl_==3],[3.2,4.3,2.6,np.where(ow_==1,4.2,5.4),np.where(ow_==1,5.2,6.8)],99.);f3=(cl_>=3)&(cl_<=6)&(lk_==0);cw=np.where(f3,np.clip(p25-.45,lo,hi),cw)
two=[k for k,q in enumerate(ch) if q[0]<=3 and not q[1] and not q[2]];mg=np.array([shapely.linestrings(ch[k][4]) for k in two],dtype=object);mt=shapely.STRtree(mg);tw=0;rev=0
for a,k in enumerate(two):
    ls=mg[a];
    if ls.length<40:continue
    v=[]
    for t in(.2,.35,.5,.65,.8):
        p=np.array(ls.interpolate(t,normalized=True).coords[0]);p2=np.array(ls.interpolate(min(1,t+4/ls.length),normalized=True).coords[0]);d=p2-p;d/=np.hypot(*d)+1e-9;best=None
        for j in mt.query(shapely.Point(p).buffer(26)):
            if j==a:continue
            q=mg[j];u=q.project(shapely.Point(p))
            if u<1 or u>q.length-1:continue
            z=np.array(q.interpolate(u).coords[0])-p;r=np.hypot(*z)
            if 5<r<26 and abs(z@d)<.35*r and(best is None or r<best[0]):best=(r,d[0]*z[1]-d[1]*z[0])
        if best:v.append(best)
    if len(v)>=3:
        r=np.median([q[0] for q in v]);side=np.median([q[1] for q in v]);tw+=1;cw[k]=min(DW[ch[k][0]][1],r/2-.5);ch[k][1]=1
        # drive on the left: the other carriageway must be on our right, (x east, z south) => cross > 0
        if side<0:
            ch[k][4]=ch[k][4][::-1];rev+=1
            if k in CY:CY[k]=(CY[k][0][::-1],CY[k][1][::-1])
L('twin carriageways found',tw,'turned',rev,'oneway main',np.mean([q[1] for q in ch if q[0]<=2]))
# ---- 4. trim buildings out of the carriageway
sg=[];sh=[];sc_=[]
for k,q in enumerate(ch):
    if q[0]<=6:
        p=shapely.get_coordinates(shapely.simplify(shapely.linestrings(q[4]),.5));sg.append(np.hstack([p[:-1],p[1:]]));sh+=[cw[k]+(.9 if k in CY and CY[k][1].max()>2 else .3 if q[0]<5 else .1)]*(len(p)-1);sc_+=[q[0]]*(len(p)-1)
sg=np.vstack(sg);sh=np.array(sh);sc_=np.array(sc_);st_=shapely.STRtree(shapely.linestrings(sg.reshape(-1,2,2)));gone=np.zeros(len(BX),bool);hit=0
for rnd in range(4):
    ii=np.arange(len(BX)) if rnd==0 else act;g=rects(ii);a,b=st_.query(g,predicate='dwithin',distance=11.5);e=ii[a];p=sg[b];d=p[:,2:]-p[:,:2];ln=np.hypot(*d.T)+1e-9;d/=ln[:,None];nx,nz=d[:,1],-d[:,0];rx,rz=BX[e]-p[:,0],BZ[e]-p[:,1];dc=rx*nx+rz*nz;t=rx*d[:,0]+rz*d[:,1];c,n_=np.cos(BY[e]),np.sin(BY[e]);pu=nx*c-nz*n_;pv=nx*n_+nz*c;ext=np.abs(pu)*BW[e]/2+np.abs(pv)*BD[e]/2;al=np.abs(d[:,0]*c-d[:,1]*n_)*BW[e]/2+np.abs(d[:,0]*n_+d[:,1]*c)*BD[e]/2
    pen=sh[b]-(np.abs(dc)-ext);ok=(pen>.05)&(t>-al*.8)&(t<ln+al*.8);e,pen,dc,pu,pv,b=[q[ok] for q in(e,pen,dc,pu,pv,b)]
    if rnd==0:L('buildings in a carriageway',len(np.unique(e)))
    if not len(e):break
    o=np.lexsort((-pen,e));_,f1=np.unique(e[o],return_index=True);o=o[f1];e,pen,dc,pu,pv,b=[q[o] for q in(e,pen,dc,pu,pv,b)]
    uax=np.abs(pu)>=np.abs(pv);k=np.where(uax,pu,pv);cut=pen/np.maximum(np.abs(k),.6);dim=np.where(uax,BW[e],BD[e]);kill=(dim-cut<2.3);gone[e[kill]]=1;e,cut,dc,k,uax=[q[~kill] for q in(e,cut,dc,k,uax)];sgn=np.sign(dc)*np.sign(k);c,n_=np.cos(BY[e]),np.sin(BY[e]);sx_=np.where(uax,c,n_)*sgn*cut/2;sz_=np.where(uax,-n_,c)*sgn*cut/2;BX[e]+=sx_;BZ[e]+=sz_;BW[e]-=np.where(uax,cut,0);BD[e]-=np.where(uax,0,cut);act=e
L('removed from roads',gone.sum());sub(~gone)
import pickle
pickle.dump(dict(ch=ch,cw=cw,CY=CY,foot=[shapely.get_coordinates(o) for o in foot],names=names,NM=NM,PO=[(t,shapely.to_wkb(q)) for t,q in PO],rn=rn),open('s3.pkl','wb'));np.savez('c.npz',BX=BX,BZ=BZ,BW=BW,BD=BD,BY=BY,BS=BS,BF=BF);L('kept',len(BX),'of',n0)
