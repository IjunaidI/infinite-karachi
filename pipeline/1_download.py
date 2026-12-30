import duckdb,os,sys,time
c=duckdb.connect('ov.db');c.execute("INSTALL httpfs;LOAD httpfs;INSTALL spatial;LOAD spatial;SET s3_region='us-west-2';")
R='s3://overturemaps-us-west-2/release/2026-12-16.0/'
B="bbox.xmin>66.85 AND bbox.xmax<67.27 AND bbox.ymin>24.74 AND bbox.ymax<25.06"
B2="bbox.xmax>66.80 AND bbox.xmin<67.32 AND bbox.ymax>24.70 AND bbox.ymin<25.10"
Q={'seg':("theme=transportation/type=segment/*","id,names.primary AS name,class,subclass,subtype,access_restrictions,road_flags,geometry",B2+" AND subtype IN ('road','rail')"),
'div':("theme=divisions/type=division/*","id,names.primary AS name,names.common['ur'] AS ur,subtype,class,population,geometry",B2),
'diva':("theme=divisions/type=division_area/*","id,names.primary AS name,subtype,class,geometry",B2),
'water':("theme=base/type=water/*","id,names.primary AS name,subtype,class,geometry",B2),
'land_use':("theme=base/type=land_use/*","id,names.primary AS name,subtype,class,geometry",B2),
'land':("theme=base/type=land/*","id,names.primary AS name,subtype,class,geometry",B2),
'poi':("theme=places/type=place/*","names.primary AS name,basic_category AS cat,confidence,geometry",B),
'diva2':("theme=divisions/type=division_area/*","id,names.primary AS name,names.common['en'] AS en,names.common['ur'] AS ur,subtype,class,geometry",B2),
'infra':("theme=base/type=infrastructure/*","names.primary AS name,subtype,class,geometry",B),
'bld':("theme=buildings/type=building/*","names.primary AS name,class,height,num_floors,sources[1].dataset AS src,geometry",B)}
for k in sys.argv[1:]:
    t=time.time();f,s,w=Q[k]
    try:
        c.execute(f"CREATE OR REPLACE TABLE {k} AS SELECT {s} FROM read_parquet('{R}{f}',hive_partitioning=0) WHERE {w}");print(k,c.execute(f'select count(*) from {k}').fetchone(),round(time.time()-t),flush=True)
    except Exception as e:print(k,'ERR',str(e)[:400],flush=True)
