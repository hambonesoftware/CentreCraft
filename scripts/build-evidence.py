"""CentreCraft 2: survey all mapped buildings using independent geographic evidence.

State Phase 2 DEM and first-return DSM are derived from LiDAR. First returns
can include vegetation, so only robust interior samples are accepted. This
is NOT a cadastral or architectural survey; facade openings remain inferred.
"""
import json, math, pathlib, sys, urllib.parse, urllib.request, datetime
import numpy as np
import rasterio
from rasterio.io import MemoryFile
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds
from rasterio.features import geometry_mask
from scipy.ndimage import distance_transform_edt, median_filter

out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else "_site")
data=json.loads((out/"campus-data.json").read_text())
old=json.loads((out/"terrain.json").read_text())
lat,lon=data["origin"]; sx=111320*math.cos(math.radians(lat))
x0,z0,step,nx,nz=-560.,-590.,1.,1121,1331
left=lon+(x0-step/2)/sx;right=lon+(x0+(nx-.5)*step)/sx
top=lat-(z0-step/2)/111132;bottom=lat-(z0+(nz-.5)*step)/111132
aff=from_bounds(left,bottom,right,top,nx,nz)
base="https://kyraster.ky.gov/arcgis/rest/services/ElevationServices/"
dem_url=base+"Ky_DEM_KYAPED_2FT_Phase2_ZMeters_WGS84WM/ImageServer"
dsm_url=base+"Ky_DSM_First_Return_2FT_Phase2/ImageServer"
errors=[]
def get(service,scale):
    params={"bbox":f"{left},{bottom},{right},{top}","bboxSR":4326,"imageSR":4326,"size":f"{nx},{nz}","format":"tiff","pixelType":"F32","interpolation":"RSP_BilinearInterpolation","renderingRule":json.dumps({"rasterFunction":"None"}),"f":"image"}
    url=service+"/exportImage?"+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={"User-Agent":"CentreCraft public geographic reconstruction"})
    with urllib.request.urlopen(req,timeout=80) as response: raw=response.read()
    with MemoryFile(raw) as mem:
        with mem.open() as ds:
            if ds.count!=1 or not ds.crs:raise RuntimeError("Expected georeferenced elevation raster")
            a=np.full((nz,nx),np.nan,np.float32)
            reproject(rasterio.band(ds,1),a,src_transform=ds.transform,src_crs=ds.crs,src_nodata=ds.nodata,dst_transform=aff,dst_crs="EPSG:4326",dst_nodata=np.nan,resampling=Resampling.bilinear)
    a*=scale
    return a
def old_height(x,z):
    u=np.clip((x-old["x0"])/old["dx"],0,old["nx"]-1);v=np.clip((z-old["z0"])/old["dz"],0,old["nz"]-1)
    i=np.minimum(old["nx"]-2,np.floor(u).astype(int));j=np.minimum(old["nz"]-2,np.floor(v).astype(int))
    a=u-i;b=v-j;g=np.array(old["offsetCm"]).reshape(old["nz"],old["nx"])/100+old["referenceElevation"]
    return (g[j,i]*(1-a)+g[j,i+1]*a)*(1-b)+(g[j+1,i]*(1-a)+g[j+1,i+1]*a)*b
dem=None;dsm=None
try:
    a=get(dem_url,1)
    valid=np.isfinite(a)&(a>100)&(a<600)
    if not valid.all():raise RuntimeError(f"DEM coverage {valid.mean():.2%}")
    xx,zz=np.meshgrid(x0+np.arange(0,nx,20)*step,z0+np.arange(0,nz,20)*step)
    difference=np.abs(a[::20,::20]-old_height(xx,zz))
    if np.median(difference)>2.0 or np.quantile(difference,.95)>6:raise RuntimeError("State DEM disagrees with existing USGS elevation")
    dem=a
    datum=old["referenceElevation"]
    # Keep datum stable so existing geographic audit and landmarks remain comparable.
    grid={"source":dem_url,"units":"m","referenceElevation":datum,"minElevation":round(float(a.min()),2),"maxElevation":round(float(a.max()),2),"spacingM":step,"x0":x0,"z0":z0,"dx":step,"dz":step,"nx":nx,"nz":nz,"offsetCm":np.rint((a-datum)*100).astype(int).ravel().tolist(),"nativeResolution":"KyFromAbove Phase 2 two-foot DEM; requested 1 m grid","comparisonMedianM":round(float(np.median(difference)),3)}
    (out/"terrain.json").write_text(json.dumps(grid,separators=(",",":")))
    print("State DEM accepted: 1 m grid;",nx*nz,"samples; USGS median difference",grid["comparisonMedianM"],"m")
except Exception as e:errors.append("State DEM: "+str(e));print(errors[-1])
if dem is not None:
    try:
        # State-plane first-return product is in US survey feet; verify against DEM.
        a=get(dsm_url,1200/3937)
        valid=np.isfinite(a)&(a>100)&(a<650)
        delta=a-dem
        if valid.mean()<.98 or np.nanmedian(delta)<-1 or np.nanmedian(delta)>12 or np.nanquantile(delta,.05)<-4:raise RuntimeError("DSM vertical units/coverage check failed")
        dsm=a
        print("First-return DSM accepted:",round(float(valid.mean())*100,2),"% coverage")
    except Exception as e:errors.append("State DSM: "+str(e));print(errors[-1])

def polygon_mask(p):
    xs=np.array([q[0] for q in p]);zs=np.array([q[1] for q in p])
    i0=max(0,int(math.floor((xs.min()-x0)/step))-1);i1=min(nx,int(math.ceil((xs.max()-x0)/step))+2)
    j0=max(0,int(math.floor((zs.min()-z0)/step))-1);j1=min(nz,int(math.ceil((zs.max()-z0)/step))+2)
    if i1<=i0 or j1<=j0:return None
    from rasterio.windows import Window,transform
    a=transform(Window(i0,j0,i1-i0,j1-j0),aff)
    coords=[(lon+x/sx,lat-z/111132) for x,z in p]
    mask=geometry_mask([{"type":"Polygon","coordinates":[coords]}],out_shape=(j1-j0,i1-i0),transform=a,invert=True)
    return i0,i1,j0,j1,mask
# Robust roof-family fitting. Hold out every fifth interior sample to test
# predictive error independently of the fitted coefficients.
def fit_roof(p,mask,support,surface,i0,j0,valid):
    j,i=np.where(valid)
    if len(i)<20:return None
    xy=np.column_stack((x0+(i0+i)*step,z0+(j0+j)*step))
    y=surface[j,i].astype(float)
    pp=np.asarray(p,float)
    edges=np.diff(pp,axis=0)
    a=edges[np.argmax(np.linalg.norm(edges,axis=1))]
    a=a/np.linalg.norm(a)
    b=np.array([-a[1],a[0]])
    u=pp@a;v=pp@b
    center=a*(u.min()+u.max())/2+b*(v.min()+v.max())/2
    hu=(u.max()-u.min())/2;hv=(v.max()-v.min())/2
    if min(hu,hv)<1:return None
    # Rectangle-family models are only appropriate for near-rectangular plans.
    rectangularity=mask.sum()*step*step/max(1,4*hu*hv)
    if rectangularity<.80:return None
    U=(xy-center)@a;V=(xy-center)@b
    predictors={"flat":np.zeros_like(U),"gable-long":np.maximum(0,hv-np.abs(V)),
                "gable-short":np.maximum(0,hu-np.abs(U)),
                "hip":np.maximum(0,np.minimum(hu-np.abs(U),hv-np.abs(V))),
                "shed-long":U+hu,"shed-short":V+hv}
    test=(i*7+j*11)%5==0
    if test.sum()<4 or (~test).sum()<12:return None
    results=[]
    for kind,f in predictors.items():
        X=np.column_stack((np.ones(len(f)),f))
        if kind=="flat":coef=np.array([np.median(y[~test]),0.])
        else:
            train=~test
            for _ in range(4):
                if train.sum()<10:break
                coef=np.linalg.lstsq(X[train],y[train],rcond=None)[0]
                residual=np.abs(y-X@coef)
                train=(~test)&(residual<=max(.30,2.5*np.median(residual[~test])))
            slope=float(coef[1])
            if abs(slope)<.10 or abs(slope)>1.5 or (kind.startswith(("gable","hip")) and slope<0):continue
        err=np.abs(y[test]-X[test]@coef)
        med=float(np.median(err));p90=float(np.quantile(err,.90))
        if med>.36 or p90>.90:continue
        # Prefer a flat family when the extra complexity brings little benefit.
        score=med+.35*p90+(.055 if kind!="flat" else 0)
        results.append((score,kind,coef,med,p90))
    if not results:return None
    _,kind,coef,med,p90=min(results,key=lambda a:a[0])
    lo=float(coef[0]);slope=float(coef[1])
    extent={"flat":0,"gable-long":hv,"gable-short":hu,"hip":min(hu,hv),"shed-long":2*hu,"shed-short":2*hv}[kind]
    hi=lo+slope*extent
    return {"family":kind,"center":center.tolist(),"axis":a.tolist(),"halfExtents":[float(hu),float(hv)],"interceptElevationM":lo,"slope":slope,"eaveElevationM":min(lo,hi),"ridgeElevationM":max(lo,hi),"validationMedianM":round(med,3),"validationP90M":round(p90,3),"holdoutSamples":int(test.sum()),"pitchDegrees":round(math.degrees(math.atan(abs(slope))),1)}

def model_height(model,x,z):
    dx=x-model["center"][0];dz=z-model["center"][1]
    ax,az=model["axis"];hu,hv=model["halfExtents"]
    u=dx*ax+dz*az;v=-dx*az+dz*ax
    kind=model["family"]
    if kind=="flat":f=np.zeros_like(u)
    elif kind=="gable-long":f=np.maximum(0,hv-np.abs(v))
    elif kind=="gable-short":f=np.maximum(0,hu-np.abs(u))
    elif kind=="hip":f=np.maximum(0,np.minimum(hu-np.abs(u),hv-np.abs(v)))
    elif kind=="shed-long":f=np.clip(u+hu,0,2*hu)
    else:f=np.clip(v+hv,0,2*hv)
    return model["interceptElevationM"]+model["slope"]*f

records={}; measured=0; fitted=0
for f in data["features"]:
    if f["kind"]!="building":continue
    id=str(f["id"]);p=f["points"];t=f.get("tags",{});r={"name":t.get("name") or "OSM "+id,"footprintSource":"OpenStreetMap","facadeStatus":"unverified","heightStatus":"estimated","roofStatus":"estimated","roofGrid":None}
    records[id]=r
    if t.get("height"):r["heightStatus"]="OSM height tag (not independently surveyed)"
    if dsm is None:continue
    region=polygon_mask(p)
    if region is None:continue
    i0,i1,j0,j1,mask=region
    ground=dem[j0:j1,i0:i1];surface=dsm[j0:j1,i0:i1]
    inner=distance_transform_edt(mask)>=2
    delta=surface-ground
    valid=inner&np.isfinite(delta)&(delta>2)&(delta<45)
    if inner.sum()<9 or valid.sum()<max(9,.72*inner.sum()):continue
    z=surface[valid];g=ground[mask]
    # Absolute elevations in a stable datum, allowing sloped sites.
    low,high=np.quantile(z,[.15,.90]);base_y=float(np.quantile(g,.90))
    eave=float(low-base_y);peak=float(high-base_y)
    if not (2.2<=eave<=35 and eave<=peak<=45 and peak-eave<=12):continue
    # Roof interior is a first-return proxy. Reject possible trees/outliers and
    # do not extrapolate raw spikes or claim exact roof planes.
    filtered=median_filter(surface,size=3,mode="nearest")
    support=mask&np.isfinite(filtered)&(filtered>=low-1.0)&(filtered<=high+1.0)
    if support.sum()<mask.sum()*.62:continue
    # Quantized absolute roof elevations, clipped to robust range. Fill unsupported
    # edge pixels using nearest supported roof sample; explicitly marked inferred.
    _,nearest=distance_transform_edt(~support,return_indices=True)
    filled=filtered[tuple(nearest)]
    filled=np.clip(filled,low-.5,high+.5)
    model=fit_roof(p,mask,support,surface,i0,j0,valid)
    if model is not None:
        # Reject unsafe extrapolation at the roof edge; keep the measured proxy.
        lo2=model['eaveElevationM']-base_y;hi2=model['ridgeElevationM']-base_y
        if not (2.2<=lo2<=35 and lo2<=hi2<=45 and hi2-lo2<=12):model=None
    if model is not None:
        xx,zz=np.meshgrid(x0+(i0+np.arange(mask.shape[1]))*step,z0+(j0+np.arange(mask.shape[0]))*step)
        filled=model_height(model,xx,zz)
        low=model['eaveElevationM'];high=model['ridgeElevationM'];eave=low-base_y;peak=high-base_y
        model['datum']=old['referenceElevation']
        fitted+=1
    # Store row runs: x index, length, absolute roof offset in quarter-meters.
    roof=[]
    for j in range(mask.shape[0]):
        i=0
        while i<mask.shape[1]:
            if not mask[j,i]:i+=1;continue
            k=i;zq=int(round((float(filled[j,i])-old["referenceElevation"])*4));i+=1
            while i<mask.shape[1] and mask[j,i] and int(round((float(filled[j,i])-old["referenceElevation"])*4))==zq:i+=1
            roof.append([j,k,i-k,zq])
    if len(roof)>12000:continue
    r.update({"heightStatus":"LiDAR-derived surface estimate","roofStatus":"validated parametric "+model["family"]+" fit" if model else "complex first-return proxy; edge cells interpolated","roofModel":model,"eaveM":round(eave,2),"peakM":round(peak,2),"eaveElevationM":round(float(low),2),"peakElevationM":round(float(high),2),"sampleCount":int(valid.sum()),"interiorCoverage":round(float(valid.sum()/inner.sum()),3),"roofGrid":{"x0":x0+i0*step,"z0":z0+j0*step,"step":step,"datum":old["referenceElevation"],"runs":roof}})
    measured+=1
# Add provenance without implying that this has surveyed facades.
curated={"843198110","843198111","843198112","843198947","843198948","843198949","843198944","862174542","843198113","339750625","862174546","843198953","843198108","843198114","843198109","338924391","338925810","843198115","338924410"}
for id in curated:
    if id in records:records[id]["facadeStatus"]="photo-referenced; dimensions and some elevations inferred"
# Local peaks in surface height above bare ground suggest canopy centres.
# Keep broad, uneven crowns. Exclude buildings, recreation surfaces and paths
# again in the renderer, where newer manually reconstructed footprints exist.
def canopy_candidates():
    if dsm is None or dem is None:
        return []
    from scipy.ndimage import maximum_filter, uniform_filter
    heights = np.nan_to_num(dsm - dem, nan=0.).clip(0, 32)
    smoothed = median_filter(heights, 3)
    peaks = maximum_filter(smoothed, 11)
    mean = uniform_filter(heights, 7)
    variance = uniform_filter(heights**2, 7) - mean**2
    cover = uniform_filter((heights > 4).astype(float), 7)
    ok = ((smoothed == peaks) & (smoothed > 6) & (variance > 1.15)
          & (cover > .45) & (mean > 4))
    return [[int(x0+i), int(z0+j), round(float(smoothed[j,i]), 1)]
            for j, i in zip(*np.where(ok))
            if -425 < x0+i < 419 and -405 < z0+j < 675]

canopies = canopy_candidates()
print("Candidate canopy peaks:", len(canopies))
inventory={"schema":2,"canopyPeaks":canopies,"generated":datetime.datetime.now(datetime.timezone.utc).isoformat(),"sources":{"dem":dem_url,"dsm":dsm_url,"osm":data["source"],"usgs":old["source"]},"terrainSpacingM":1 if dem is not None else old["spacingM"],"buildingCount":len(records),"lidarRoofCount":measured,"fittedRoofCount":fitted,"errors":errors,"buildings":records}
(out/"building-evidence.json").write_text(json.dumps(inventory,separators=(",",":")))
print("CentreCraft evidence:",len(records),"mapped buildings;",measured,"accepted LiDAR-derived roof proxies;",fitted,"validated roof family fits; terrain",inventory["terrainSpacingM"],"m")
from collections import Counter
print("Roof family audit:",json.dumps(dict(Counter(r["roofModel"]["family"] if r.get("roofModel") else "complex" if r.get("roofGrid") else "unmeasured" for r in records.values()))))
for id in curated:
    r=records.get(id,{})
    print("Landmark roof audit:",r.get("name"),json.dumps({k:r.get(k) for k in ("eaveM","peakM","roofModel","roofStatus")}))
