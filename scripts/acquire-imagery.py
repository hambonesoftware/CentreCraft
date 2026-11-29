"""Acquire licensed real imagery for CentreCraft. Never synthesize observations.
Uses Kentucky's public domain orthophotos, STAC catalog and KartaView metadata.
No Google imagery is copied. Source acquisition failures do not change models.
"""
import datetime, json, math, pathlib, sys, urllib.parse, urllib.request
import numpy as np
import rasterio
from rasterio.warp import transform
from rasterio.features import geometry_mask
from rasterio.windows import from_bounds
from PIL import Image

out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else "_site")
data=json.loads((out/"campus-data.json").read_text())
lat0,lon0=data["origin"]
scale=111320*math.cos(math.radians(lat0))
def ll(p):
    return (lon0+p[0]/scale,lat0-p[1]/111132)
def get(url,timeout=30):
    req=urllib.request.Request(url,headers={"User-Agent":"CentreCraft public architectural research (github.com/hambonesoftware/CentreCraft)"})
    with urllib.request.urlopen(req,timeout=timeout) as f:
        return json.load(f)
stac="https://spved5ihrl.execute-api.us-west-2.amazonaws.com"
manifest={"generated":datetime.datetime.now(datetime.timezone.utc).isoformat(),"attribution":"KyFromAbove / Kentucky Division of Geographic Information (public domain with attribution)","buildings":{},"catalog":{},"errors":[]}
ids={"862174546","338925810","843198115","338924410","843198108","843198114","843198109","338924391","843198953"}
features=[f for f in data["features"] if f["kind"]=="building" and (str(f["id"]) in ids or f.get("tags",{}).get("name"))]
bbox=data["bbox"]
def search(collection):
    q=urllib.parse.urlencode({"collections":collection,"bbox":",".join(map(str,bbox)),"limit":20})
    result=get(stac+"/search?"+q)
    return result.get("features",[])
def asset_url(a):
    href=a.get("href","")
    if href.startswith("s3://"):
        b,k=href[5:].split("/",1)
        href="https://"+b+".s3.us-west-2.amazonaws.com/"+urllib.parse.quote(k,safe="/")
    return href
def image_assets(item):
    return [asset_url(a) for a in item.get("assets",{}).values() if asset_url(a).lower().split("?")[0].endswith((".tif",".tiff"))]
for collection in ["orthos-phase3","laz-phase3","dem-phase3","laz-phase2","dem-phase2","laz-phase1","dem-phase1"]:
    try:
        items=search(collection)
        manifest["catalog"][collection]=[{"id":f.get("id"),"datetime":f.get("properties",{}).get("datetime"),"bbox":f.get("bbox"),"assets":[asset_url(a) for a in f.get("assets",{}).values() if asset_url(a)]} for f in items]
        print("KY catalog",collection,len(items))
    except Exception as e:
        manifest["errors"].append(collection+": "+str(e))
try:
    ortho=search("orthos-phase3")
    ortho.sort(key=lambda f:f.get("properties",{}).get("datetime") or "",reverse=True)
except Exception as e:
    ortho=[]
    manifest["errors"].append("Ortho search: "+str(e))
# Per-building actual orthophoto crops plus a conservative roof color sample.
# Crops are explicitly overhead, not facade imagery or a complete roof survey.
(out/"reference-images").mkdir(exist_ok=True)
for f in features:
    id=str(f["id"]); name=f["tags"].get("name",id); coords=[ll(p) for p in f["points"]]
    x=sum(p[0] for p in coords[:-1])/max(1,len(coords)-1); y=sum(p[1] for p in coords[:-1])/max(1,len(coords)-1)
    rec={"name":name,"lat":y,"lon":x,"streetPhotos":[],"streetStatus":"not checked","orthoStatus":"not acquired","obliqueStatus":"catalog viewer; not downloaded"}
    manifest["buildings"][id]=rec
    rec["obliqueViewer"]="https://kygeonet.ky.gov/catalogexplorer/"
    rec["mapillaryViewer"]="https://www.mapillary.com/app/?lat="+str(y)+"&lng="+str(x)+"&z=18"
    for item in ortho:
        bb=item.get("bbox")
        if bb and not(bb[0]<=x<=bb[2] and bb[1]<=y<=bb[3]):continue
        for url in image_assets(item)[:2]:
            try:
                with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",GDAL_HTTP_TIMEOUT="20",GDAL_HTTP_MAX_RETRY="1"):
                    with rasterio.open(url) as ds:
                        if ds.count<3:continue
                        xx,yy=transform("EPSG:4326",ds.crs,[p[0] for p in coords],[p[1] for p in coords])
                        pad=25 if ds.crs and "foot" in str(ds.crs.linear_units).lower() else 8
                        win=from_bounds(min(xx)-pad,min(yy)-pad,max(xx)+pad,max(yy)+pad,ds.transform).round_offsets().round_lengths()
                        win=win.intersection(rasterio.windows.Window(0,0,ds.width,ds.height))
                        if win.width<5 or win.height<5:continue
                        ratio=max(1,win.width/900,win.height/900)
                        w,h=max(5,int(win.width/ratio)),max(5,int(win.height/ratio))
                        rgb=ds.read([1,2,3],window=win,out_shape=(3,h,w),resampling=rasterio.enums.Resampling.bilinear)
                        if rgb.dtype!=np.uint8:continue
                        affine=ds.window_transform(win)*rasterio.Affine.scale(win.width/w,win.height/h)
                        mask=geometry_mask([{"type":"Polygon","coordinates":[list(zip(xx,yy))]}],out_shape=(h,w),transform=affine,invert=True)
                        pix=rgb.transpose(1,2,0); sample=pix[mask].astype(float)
                        # Reject dark pixels and obvious vegetation; avoid inventing material evidence.
                        valid=sample[(sample.mean(axis=1)>35)&(sample.mean(axis=1)<245)&(sample[:,1]<sample[:,0]*1.18)]
                        path="reference-images/"+id+".jpg"
                        Image.fromarray(pix).save(out/path,quality=88)
                        rec.update({"orthoStatus":"actual overhead crop","image":path,"orthoSource":url,"orthoItem":item.get("id"),"orthoDate":item.get("properties",{}).get("datetime")})
                        if len(valid)>100 and len(valid)>len(sample)*.45:
                            med=np.median(valid,axis=0).round().astype(int)
                            rec["roofColorSample"]="#%02x%02x%02x"%tuple(med)
                            rec["roofSamplePixels"]=len(valid)
                        print("Actual ortho crop:",name,rec.get("roofColorSample","no reliable color sample"))
                break
            except Exception as e:
                rec["orthoError"]=str(e)[:200]
        if "image" in rec:break
# Query a documented public street-photo endpoint once for the campus center.
# Never infer actual coverage solely from a map link.
try:
    q=urllib.parse.urlencode({"lat":lat0,"lng":lon0,"zoomLevel":17})
    result=get("https://api.kartaview.org/2.0/photo/?"+q)
    (out/"street-photo-response.json").write_text(json.dumps(result))
    payload=result.get("result",{})
    if isinstance(payload,dict):payload=payload.get("data",payload.get("photos",[]))
    if not isinstance(payload,list):payload=[]
    for rec in manifest["buildings"].values():
        rec["streetStatus"]="queried; no confirmed matching photos"
        for photo in payload:
            try:
                a=float(photo.get("lat",photo.get("latitude")));b=float(photo.get("lng",photo.get("lon",photo.get("longitude"))))
                d=math.hypot((a-rec["lat"])*111132,(b-rec["lon"])*scale)
                if d<=100:
                    rec["streetPhotos"].append({"id":photo.get("id"),"lat":a,"lon":b,"distanceM":round(d,1),"heading":photo.get("heading"),"sequenceId":photo.get("sequenceId")})
            except (ValueError,TypeError,AttributeError):continue
        rec["streetPhotos"].sort(key=lambda p:p["distanceM"])
        rec["streetPhotos"]=rec["streetPhotos"][:20]
        if rec["streetPhotos"]:rec["streetStatus"]="nearby photo records; visibility not checked"
    print("KartaView returned",len(payload),"photo records")
except Exception as e:
    manifest["errors"].append("KartaView: "+str(e))
    for rec in manifest["buildings"].values():rec["streetStatus"]="provider unavailable"
(out/"imagery-survey.json").write_text(json.dumps(manifest,indent=2))
print("Imagery survey:",len(manifest["buildings"]),"landmarks,",sum("image" in r for r in manifest["buildings"].values()),"actual overhead crops")
