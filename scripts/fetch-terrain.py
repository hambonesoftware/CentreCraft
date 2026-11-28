"""Download raw USGS 3DEP bare-earth heights; export a local metric grid.
The requested grid interval is not a claim about native survey resolution.
"""
import json, math, pathlib, sys, urllib.parse, urllib.request
import numpy as np
import rasterio
from rasterio.io import MemoryFile
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds

out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else "_site")
data=json.loads((out/"campus-data.json").read_text())
lat,lon=data["origin"]
sx=111320*math.cos(math.radians(lat))
x0,z0,dx,dz,nx,nz=-560.,-590.,2.5,2.5,449,473
left=lon+(x0-dx/2)/sx
right=lon+(x0+(nx-.5)*dx)/sx
top=lat-(z0-dz/2)/111132
bottom=lat-(z0+(nz-.5)*dz)/111132
service="https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer"
params={"bbox":f"{left},{bottom},{right},{top}","bboxSR":4326,"imageSR":4326,"size":f"{nx},{nz}","format":"tiff","pixelType":"F32","interpolation":"RSP_BilinearInterpolation","renderingRule":json.dumps({"rasterFunction":"None"}),"f":"image"}
url=service+"/exportImage?"+urllib.parse.urlencode(params)
req=urllib.request.Request(url,headers={"User-Agent":"CentreCraft geographic reconstruction"})
with urllib.request.urlopen(req,timeout=100) as response:
    raw=response.read()
if len(raw)<1000: raise RuntimeError("Unexpected DEM response")
with MemoryFile(raw) as mem:
    with mem.open() as ds:
        if ds.count!=1 or not ds.crs: raise RuntimeError("Expected georeferenced single-band elevation")
        values=np.full((nz,nx),np.nan,dtype=np.float32)
        reproject(source=rasterio.band(ds,1),destination=values,src_transform=ds.transform,src_crs=ds.crs,src_nodata=ds.nodata,dst_transform=from_bounds(left,bottom,right,top,nx,nz),dst_crs="EPSG:4326",dst_nodata=np.nan,resampling=Resampling.bilinear)
valid=np.isfinite(values)&(values>100)&(values<600)
if not valid.all(): raise RuntimeError(f"Invalid DEM coverage: {valid.mean():.2%}")
lo,hi=float(values.min()),float(values.max())
if hi-lo<1 or hi-lo>150: raise RuntimeError(f"Unexpected DEM relief {hi-lo:.2f} m")
datum=round(float(np.median(values)),2)
# Store centimetre offsets from reference height; no vertical exaggeration.
offsets=np.rint((values-datum)*100).astype(int)
grid={"source":service,"units":"m","referenceElevation":datum,"minElevation":round(lo,2),"maxElevation":round(hi,2),"spacingM":dx,"x0":x0,"z0":z0,"dx":dx,"dz":dz,"nx":nx,"nz":nz,"offsetCm":offsets.flatten().tolist(),"nativeResolution":"not verified; USGS multi-resolution service"}
(out/"terrain.json").write_text(json.dumps(grid,separators=(",",":")))
print(f"USGS terrain: {nx} x {nz} samples; {lo:.2f} to {hi:.2f} m; relief {hi-lo:.2f} m; spacing {dx} m")
