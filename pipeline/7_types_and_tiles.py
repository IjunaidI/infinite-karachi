src=open('5_base_maps.py').read();exec(src[:src.index('# ---- coast')])
import pickle,shutil
DB=c
def geo(q):
    R=DB.execute(q).fetchnumpy();g=shapely.from_wkb(np.array([bytes(z) for z in R['w']],dtype=object));return R,shapely.transform(g,lambda a:np.c_[a[:,0]-OX,-(a[:,1]-OY)])
s3=pickle.load(open('s3.pkl','rb'));ch,cw,CY,foot,names,NM,rn=[s3[k] for k in('ch','cw','CY','foot','names','NM','rn')];PO=[(t,shapely.from_wkb(q)) for t,q in s3['PO']]
q=np.load('c.npz');BX,BZ,BW,BD,BY,BS,BF=[q[k].copy() for k in('BX','BZ','BW','BD','BY','BS','BF')];N=len(BX);h,w=Z.shape;Dn=np.load('f.npz')['D'];meta=json.load(open('meta.json'));LM=meta['lm']
TY='raw old colonial flats tower villa sea shed mosque house shack goth rawtall rawshop portions villa70 villatile villaglass quarters walkup plotapt highrise deco timber godown plaza mall glass brutal hotel market school hospital church temple shrine shopmosque pump shaadi cinema govt factory mill tanks coldstore clinic frame watertower college station'.split();TI={k:i for i,k in enumerate(TY)};L('types',len(TY))
ty=BS.astype(int).copy();ar=BW*BD;asp=np.maximum(BW,BD)/np.maximum(1,np.minimum(BW,BD));ii=np.clip(((BZ-Z0)//F).astype(int),0,h-1);jj=np.clip(((BX-X0)//F).astype(int),0,w-1);zn=Z[ii,jj];dn=Dn[ii,jj];rng=np.random.default_rng(11);u=rng.random(N);v=rng.random(N)
# patches: neighbours tend to be built alike
gh=lambda c,sd:(lambda a,b:((a*374761393+b*668265263+sd*1440662683)%1000003%997)/997.)(((BX-X0)//c).astype(np.int64),((BZ-Z0)//c).astype(np.int64))
pa,pb=gh(240,1),gh(430,2)
seg_=[];scl=[]
for k,c in enumerate(ch):
    if c[0]<=5:
        p=shapely.get_coordinates(shapely.simplify(shapely.linestrings(c[4]),2.));seg_.append(np.hstack([p[:-1],p[1:]]));scl+=[c[0]]*(len(p)-1)
seg_=np.vstack(seg_).reshape(-1,2,2);scl=np.array(scl);pts=shapely.points(BX,BZ)
def front(m,extra):
    t=shapely.STRtree(shapely.linestrings(seg_[m]));i,d=t.query_nearest(pts,max_distance=60,return_distance=True,all_matches=False);o=np.full(N,99.);o[i[0]]=d;return o-np.minimum(BW,BD)/2<extra
main=front(scl<=3,16);busy=front(scl<=4,12);L('front',main.mean(),busy.mean())
S=lambda k,m:ty.__setitem__(m,TI[k])
is_=lambda k:ty==TI[k];km=np.hypot(BX,BZ)/1000
# --- katchi abadis
r=is_('raw');S('house',r&(pa<.08)&(ar>45));S('rawtall',r&(ar>24)&(ar<100)&((busy&(u<.3))|(u<.1)));S('rawshop',is_('raw')&busy&(v<.75));S('shack',is_('raw')&(ar<38)&((dn<38)&(u<.5)|(pb<.07)&(u<.7)|(u<.035)));S('goth',(is_('raw')|is_('house'))&(((zn==0)&(ar<130))|(dn<9)&(km>9))&(u<.6))
BF[is_('shack')|is_('goth')]=1;m=is_('rawtall');BF[m]=(4+np.floor(v*2.4))[m];m=is_('rawshop');BF[m]=np.maximum(2,BF[m])
# --- planned housing
r=is_('house');S('quarters',r&(ar>28)&(ar<120)&(pb<.13));S('portions',is_('house')&(ar>60)&(u<.24+.3*(pa>.75)));S('villa70',is_('house')&(ar>150)&(u<.45));S('plaza',is_('house')&main&(ar>150)&(v<.4))
m=is_('quarters');BF[m]=1+(v[m]<.2);m=is_('portions');BF[m]=3+(v[m]<.3)
r=is_('villa');S('villatile',r&(u<.2));S('villaglass',r&(u>=.2)&(u<.45));S('villa70',r&(u>=.45)&(u<.63));S('portions',r&(u>=.63)&(u<.72)&(ar<330));S('plaza',is_('villa')&main&(v<.25))
r=is_('flats');S('walkup',r&((asp>1.9)|(u<.25)));S('plotapt',is_('flats')&(u<.62));m=is_('walkup');BF[m]=np.clip(BF[m],4,5);m=is_('plotapt')&(BF<5);BF[m]=5+(v[m]*3).astype(int);S('plaza',(is_('flats')|is_('plotapt'))&main&(v<.22))
r=is_('sea');S('highrise',r&((u<.5)|(BF>11)));m=is_('highrise');BF[m]=np.maximum(BF[m],(9+np.floor(v*11))[m].astype(int))
# --- old city and offices
r=is_('old');S('timber',r&(u<.28)&(ar<260));S('deco',is_('old')&(u<.42)&(ar>70));S('godown',is_('old')&(ar>260)&(v<.5));S('plaza',is_('old')&main&(ar>110)&(v<.4));m=is_('godown');BF[m]=2
r=is_('colonial');S('deco',r&(u<.2)&(ar>80));S('godown',is_('colonial')&(ar>300)&(v<.2))
r=is_('tower');S('glass',r&(u<.38));S('brutal',r&(u>=.38)&(u<.72))
# --- industry
r=is_('shed');S('factory',r&(ar>420)&(u<.36));S('mill',is_('shed')&(ar>1100)&(u<.52));S('coldstore',is_('shed')&(ar>260)&(v<.18))
r=np.isin(ty,[TI[k] for k in('house','portions','villa','flats','plotapt','walkup','raw','rawtall','villaglass','highrise')]);S('frame',r&(gh(17,5)*.5+u*.5<np.where(zn==0,.09,.055)));m=is_('frame');BF[m]=np.maximum(2,BF[m])
S('shopmosque',is_('mosque')&(ar<190)&busy)
# --- what the map says a building is
tr_=shapely.STRtree(pts)
def rect_at(x,z,rad,amin):
    k=tr_.query(shapely.Point(x,z).buffer(rad+25));
    if not len(k):return None
    c,s_=np.cos(BY[k]),np.sin(BY[k]);dx,dz=x-BX[k],z-BZ[k];a=np.maximum(np.abs(dx*c-dz*s_)-BW[k]/2,0);b=np.maximum(np.abs(dx*s_+dz*c)-BD[k]/2,0);d=np.hypot(a,b);ok=(d<rad)&(ar[k]>=amin)
    if not ok.any():return None
    k,d=k[ok],d[ok];return k[np.lexsort((-ar[k],np.round(d/3)))[0]]
fixed=np.zeros(N,np.uint8);cnt=collections.Counter()
def put(kind,x,z,rad,amin,pr,fl=None):
    k=rect_at(x,z,rad,amin)
    if k is None or fixed[k]>=pr:return False
    ty[k]=TI[kind];fixed[k]=pr;cnt[kind]+=1
    if fl:BF[k]=np.clip(BF[k],*fl)
    return True
R,gp=geo(f"select name,cat,confidence cf,{P} w from poi where confidence>.45");xy=shapely.get_coordinates(gp);pumps=[]
for k in range(len(gp)):
    c=s(R['cat'][k]) or '';n=(s(R['name'][k]) or '').lower();x,z=xy[k]
    if c=='gas_station':pumps.append((x,z))
    elif c=='christian_place_of_worship' or re.search(r'\b(church|cathedral)\b',n):put('church',x,z,14,60,9,(1,2))
    elif c=='hindu_place_of_worship' or re.search(r'mandir|\btemple\b',n):put('temple',x,z,14,40,9,(1,2))
    elif re.search(r'\b(dargah|shrine|darbar)\b',n):put('shrine',x,z,14,40,9,(1,2))
    elif c=='muslim_place_of_worship' or re.search('masjid|mosque|مسجد',n):
        k2=rect_at(x,z,10,60)
        if k2 is not None:put('shopmosque' if ar[k2]<150 and busy[k2] else 'mosque',x,z,10,60,8,(1,3))
    elif c=='hospital':put('hospital',x,z,12,240,7,(2,8)) or put('clinic',x,z,8,60,5)
    elif c in('outpatient_care_facility','diagnostics_imaging_or_lab_service','specialized_medical_facility','dental_clinic','health_care','surgery'):put('clinic',x,z,6,60,4)
    elif c in('college_university','campus_building','research_institute'):put('college',x,z,14,350,6,(2,6))
    elif c in('place_of_learning','high_school','elementary_school','middle_school','preschool','education','specialty_school') and re.search('school|academy|grammar|montessori|public|foundation|cadet',n):put('school',x,z,10,130,6,(2,4))
    elif c=='shopping_mall' or c=='department_store':put('mall',x,z,14,900,7,(3,6)) or put('plaza',x,z,10,140,5,(3,6))
    elif c in('hotel','lodging'):put('hotel',x,z,10,260,5,(3,14))
    elif c=='movie_theater' or re.search(r'\bcinema\b|cineplex',n):put('cinema',x,z,14,220,8,(2,4))
    elif c in('government_office','courthouse','police_station','community_and_government','museum'):put('govt',x,z,12,180,6,(2,5))
    elif re.search('banquet|marriage|shaadi|shadi|marquee|wedding|lawn',n) and c in('event_or_party_service','event_venue','professional_service',''):put('shaadi',x,z,14,300,6,(2,3))
    elif c in('bank_or_credit_union','corporate_or_business_office') and u[k%N]<.6:put('brutal' if v[k%N]<.5 else 'glass',x,z,8,420,3,(4,18))
    elif c in('manufacturer','b2b_industrial_and_machine_service'):put('factory',x,z,12,500,3,(1,3))
    elif c=='farmers_market':put('market',x,z,16,250,6,(1,2))
    elif c=='train_station':put('station',x,z,30,200,9,(1,2))
# school, hospital and station plots; OSM's own building classes
R,gl=geo(f"select subtype,class,{P} w from land_use where subtype in('education','medical') or class in('commercial','retail')")
for k in range(len(gl)):
    i=tr_.query(gl[k],predicate='contains');i=i[fixed[i]<6]
    if not len(i):continue
    c=s(R['class'][k]);kd={'school':'school','college':'college','university':'college','kindergarten':'school','hospital':'hospital','clinic':'hospital'}.get(c)
    if kd:
        b=i[ar[i]>110];ty[b]=TI[kd];fixed[b]=6;BF[b]=np.clip(BF[b],2,4 if kd!='hospital' else 6);cnt[kd+'*']+=len(b)
R,gb=geo(f"select class,{P} w from bld where class is not null and class not in('house','apartments','mosque','residential')");cx=shapely.get_coordinates(shapely.centroid(gb));M={'industrial':'factory','commercial':'plaza','university':'college','school':'school','hospital':'hospital','college':'college','hangar':'coldstore','warehouse':'coldstore','hotel':'hotel','office':'glass','library':'govt','public':'govt','civic':'govt','government':'govt','train_station':'station','retail':'plaza','church':'church','parking':'frame','roof':'market'}
for k in range(len(gb)):
    c=M.get(s(R['class'][k]))
    if c:put(c,*cx[k],4,80,7)
L('from the map',cnt)
# petrol pumps, water towers, tanks: their own plots
add=[];kill=np.zeros(N,bool);mrd=shapely.STRtree(shapely.linestrings(seg_[scl<=4]));msg=seg_[scl<=4]
def clear(x,z,r):
    k=tr_.query(shapely.Point(x,z).buffer(r+20));d=np.hypot(BX[k]-x,BZ[k]-z)-np.minimum(BW[k],BD[k])/2;kill[k[(d<r)&(fixed[k]<8)]]=1
for x,z in pumps:
    j=mrd.query_nearest(shapely.Point(x,z),max_distance=70,return_distance=True)
    if not len(j[0]):continue
    a,b=msg[j[0][0]];d=(b-a)/(np.hypot(*(b-a))+1e-9);t=np.clip((np.array([x,z])-a)@d,0,np.hypot(*(b-a)));q0=a+d*t;off=np.array([x,z])-q0;r=np.hypot(*off);nn=off/r if r>2 else np.array([d[1],-d[0]]);c0=q0+nn*22.
    if any(np.hypot(c0[0]-e[0],c0[1]-e[1])<32 for e in add):continue
    # model front (+z local) faces the road: front dir = -nn = (sin yaw, cos yaw)
    add.append((c0[0],c0[1],22,18,np.arctan2(-nn[0],-nn[1]),TI['pump'],1));clear(c0[0],c0[1],13)
np_=len(add);R,gi=geo(f"select subtype,class,{P} w from infra where class in('storage_tank','water_tower','silo')")
for k in range(len(gi)):
    c=shapely.centroid(gi[k]);a=shapely.area(gi[k]);d=np.clip(np.sqrt(a*1.27),6,60) if a>5 else 9;kd='watertower' if s(R['class'][k])=='water_tower' else 'tanks'
    if kd=='watertower':d=10
    if any(np.hypot(c.x-e[0],c.y-e[1])<d*.7 for e in add[np_:]):continue
    add.append((c.x,c.y,d,d,0,TI[kd],3));clear(c.x,c.y,d*.45)
# overhead water tanks stand in most public housing schemes: one here and there in open plots of planned areas
L('added pumps',np_,'tanks',len(add)-np_,'cleared',kill.sum())
yawf=np.zeros(N+len(add));ad=np.array(add);k=~kill
BX,BZ,BW,BD,BY,BF,ty=[np.r_[a[k],ad[:,i]] for a,i in((BX,0),(BZ,1),(BW,2),(BD,3),(BY,4),(BF,6),(ty,5))];ty=ty.astype(int);BF=np.clip(BF,1,26).astype(int);full=np.r_[np.zeros(k.sum(),bool),np.ones(len(add),bool)]
c=np.bincount(ty,minlength=len(TY));print({t:int(n) for t,n in zip(TY,c)})
# ---- lines and points for the tiles
R,gw=geo(f"select {P} w from infra where class in('wall','city_wall') and ST_GeometryType(geometry)::varchar like '%LINE%'");walls=shapely.simplify(gw,.8)
R,gt=geo(f"select {P} w from infra where class='power_line' and ST_GeometryType(geometry)::varchar like '%LINE%'")
R,gr=geo(f"select class,ST_GeometryType(geometry)::varchar as t,{P} w from infra where class in('runway','taxiway','apron')");L('airport',collections.Counter(zip([s(x) for x in R['class']],[s(x) for x in R['t']])))
planes=[]
for k in range(len(gr)):
    c=s(R['class'][k])
    if gr[k].geom_type=='LineString':ch.append([9,0,0,-1,shapely.get_coordinates(shapely.segmentize(gr[k],70))]);cw=np.r_[cw,23. if c=='runway' else 9.]
    elif c=='apron':
        PO.append((7,np.array([gr[k]])));b=gr[k].bounds;n=0
        for x in np.arange(b[0]+30,b[2],62):
            for z in np.arange(b[1]+30,b[3],62):
                if n<7 and gr[k].buffer(-24).contains(shapely.Point(x,z)):planes.append((x,z,round(float((x*7+z)%6.28),2)));n+=1
# slope guard: nothing steeper than 1 in 9
for k,(p,y) in CY.items():
    d=np.hypot(*np.diff(p,axis=0).T);y=y.copy()
    for i in range(1,len(y)):y[i]=max(y[i],y[i-1]-.11*d[i-1])
    for i in range(len(y)-2,-1,-1):y[i]=max(y[i],y[i+1]-.11*d[i])
    CY[k]=(p,y)
# ---- roads per tile, now with width and height
tr=collections.defaultdict(list)
for ci,(cl,ow,lk,nm,p) in enumerate(ch):
    if ci in CY:p,y=CY[ci]
    else:
        p=shapely.get_coordinates(shapely.simplify(shapely.linestrings(p),.6 if cl<8 else 1.5))
        if cl<=4:p=shapely.get_coordinates(shapely.segmentize(shapely.linestrings(p),70))
        y=np.zeros(len(p))
    if ci in CY: # thin out the level parts
        kp=np.ones(len(p),bool);last=0
        for i in range(1,len(p)-1):
            if y[i]<.05 and y[i-1]<.05 and y[i+1]<.05 and np.hypot(*(p[i+1]-p[last]))<60:
                a,b=p[last],p[i+1];d=b-a;e=abs(d[0]*(p[i,1]-a[1])-d[1]*(p[i,0]-a[0]))/(np.hypot(*d)+1e-9)
                if e<.4:kp[i]=0;continue
            last=i
        p,y=p[kp],y[kp]
    if len(p)<2:continue
    d=np.hypot(*np.diff(p,axis=0).T);s0=np.r_[0,np.cumsum(d)];tot=s0[-1];g=26+(20 if cl==9 else 0);lo=np.minimum(p[:-1],p[1:])-g;hi=np.maximum(p[:-1],p[1:])+g;a0=np.floor(lo/TS).astype(int);a1=np.floor(hi/TS).astype(int)
    for tx in range(a0[:,0].min(),a1[:,0].max()+1):
        for tz in range(a0[:,1].min(),a1[:,1].max()+1):
            m=(a0[:,0]<=tx)&(a1[:,0]>=tx)&(a0[:,1]<=tz)&(a1[:,1]>=tz)
            if not m.any():continue
            z=np.flatnonzero(np.diff(np.r_[0,m.astype(int),0]))
            for i0,i1 in zip(z[::2],z[1::2]):tr[tx,tz].append((cl|ow<<4|lk<<5,nm,ci,s0[i0],tot,p[i0:i1+1],y[i0:i1+1],cw[ci]))
def lin(gs,x0,z0,own=True):
    o=[]
    for q in gs:
        p=shapely.get_coordinates(q)
        for a,b in zip(p[:-1],p[1:]):
            m=(a+b)/2
            if x0<=m[0]<x0+TS and z0<=m[1]<z0+TS:o.append([round(float(v),1) for v in(a[0]-x0,a[1]-z0,b[0]-x0,b[1]-z0)])
    return o
wt_=shapely.STRtree(walls);pt_=shapely.STRtree(gt);FT=np.array([np.r_[p[0],p[-1]] for p in foot]);
fe=lambda v:v;en=lambda v:np.where(v<40,np.round(v/.25),160+np.round((np.minimum(v,230)-40)/2)).astype(np.uint8)
mrg=16;tot=0;idx=[];shutil.rmtree('../map/t',ignore_errors=True);os.makedirs('../map/t');tx0=np.floor(BX/TS).astype(int);sizes=[]
for tz in range(-7,5):
    for tx in range(-7,8):
        x0,z0=tx*TS,tz*TS;m=(BX>=x0-mrg)&(BX<x0+TS+mrg)&(BZ>=z0-mrg)&(BZ<z0+TS+mrg);i=np.flatnonzero(m);i=i[np.lexsort(((BX[i]-x0)//192,(BZ[i]-z0)//192))];i0,j0=(z0-Z0)//F,(x0-X0)//F;zz=Z[i0:i0+64,j0:j0+64];rds=tr.get((tx,tz),[])
        if not len(i) and not rds and (zz==15).all():continue
        rec=np.zeros((len(i),9),np.uint8);ux=np.clip(np.round((BX[i]-x0+mrg)*16),0,65535).astype(np.uint16);uz=np.clip(np.round((BZ[i]-z0+mrg)*16),0,65535).astype(np.uint16)
        a=np.where(full[i],BY[i]%(2*np.pi)/2,BY[i]%np.pi);rec[:,0]=ux&255;rec[:,1]=ux>>8;rec[:,2]=uz&255;rec[:,3]=uz>>8;rec[:,4]=en(BW[i]);rec[:,5]=en(BD[i]);rec[:,6]=np.round(a/np.pi*256).astype(int)&255;rec[:,7]=ty[i];rec[:,8]=BF[i]
        loc={};ln=[];ri=[];pts=[];ys=[]
        for (cl,nm,ci,s0,tt,p,y,cwd) in rds:
            if nm>=0 and nm not in loc:loc[nm]=len(ln);ln.append(rn[nm])
            ri+=[cl,loc.get(nm,-1),len(p),ci%30000,int(s0)&0x7fff,int(s0)>>15,min(32767,int(tt)),int(round(cwd*100))];pts.append(np.round((p-[x0,z0])*4).clip(-32000,32000).astype(np.int16).ravel());ys.append(np.round(y*10).clip(0,255).astype(np.uint8))
        polys=[];bx=shapely.box(x0-20,z0-20,x0+TS+20,z0+TS+20)
        for t,g2 in PO:
            for q in shapely.get_parts(shapely.clip_by_rect(g2[shapely.intersects(g2,bx)],x0-20,z0-20,x0+TS+20,z0+TS+20)):
                for p in shapely.get_parts(q):
                    if p.geom_type=='Polygon' and p.area>25:polys.append([t,*[np.round((np.asarray(rg.coords)-[x0,z0])*2).astype(int).ravel().tolist() for rg in[p.exterior,*p.interiors]]])
        nn=NM[i0:i0+64,j0:j0+64];un=[int(v) for v in np.unique(nn) if v>=0][:254];mp={v:k for k,v in enumerate(un)};ng=np.vectorize(lambda v:mp.get(int(v),255))(nn).astype(np.uint8)
        fb=[[round(float(v),1) for v in(f[0]-x0,f[1]-z0,f[2]-x0,f[3]-z0)] for f in FT if x0<=(f[0]+f[2])/2<x0+TS and z0<=(f[1]+f[3])/2<z0+TS];pn=[[round(float(a-x0),1),round(float(b-z0),1),c] for a,b,c in planes if x0<=a<x0+TS and z0<=b<z0+TS]
        hd=json.dumps({'names':[names[v] for v in un],'roads':ln,'polys':polys,'fb':fb,'wl':lin(walls[wt_.query(bx)],x0,z0),'pl':lin(gt[pt_.query(bx)],x0,z0),'pn':pn},separators=(',',':'),ensure_ascii=False).encode();hd+=b' '*((-len(hd))%4)
        PT=(np.concatenate(pts).tobytes() if pts else b'');YS=(np.concatenate(ys).tobytes() if ys else b'');raw=struct.pack('<5I',len(hd),len(i),len(ri)//8,len(PT)//2,2)+hd+rec.tobytes()+np.array(ri,np.int16).tobytes()+PT+YS+zz.tobytes()+ng.tobytes()
        o=json.dumps([base64.b64encode(gzip.compress(raw,9)).decode()]);open(f'../map/t/{tx}_{tz}.json','w').write(o);tot+=len(o);idx.append(f'{tx}_{tz}')
L('tiles',len(idx),'MB',tot/1e6,'same set',set(idx)==set(meta['tiles']))
sp=[(k,CY[k]) for k in CY if CY[k][1].max()>5];sp.sort(key=lambda q:-len(q[1][0]));print('flyover spots',[(rn[ch[k][3]] if ch[k][3]>=0 else None,*[int(x) for x in c[0][c[1].argmax()]],round(float(c[1].max()),1)) for k,c in sp[:14]])
for kd in('school','hospital','church','temple','pump','shaadi','mill','tanks','watertower','cinema','station','shrine'):
    k=np.flatnonzero(ty==TI[kd]);print(kd,[(int(BX[i]),int(BZ[i])) for i in k[np.argsort(np.hypot(BX[k]+1000,BZ[k]-1500))[:3]]])
