"""Fetch and normalize an OpenStreetMap extract for CentreCraft.
Coordinates: east +X, south +Z, local tangent plane in metres.
No inferred terrain elevations or survey-quality heights.
"""
import json, math, pathlib, sys, urllib.request, time, xml.etree.ElementTree as ET
bbox=(-84.787,37.640,-84.775,37.650)
lat0,lon0=37.645,-84.781
url="https://api.openstreetmap.org/api/0.6/map?bbox="+",".join(map(str,bbox))
raw=None
for attempt in range(3):
    try:
        req=urllib.request.Request(url,headers={"User-Agent":"CentreCraft campus reconstruction (github.com/hambonesoftware/CentreCraft)"})
        with urllib.request.urlopen(req,timeout=70) as res: raw=res.read()
        break
    except Exception as e:
        print("Map download attempt",attempt+1,e)
        if attempt<2: time.sleep(8*(attempt+1))
if raw is None: sys.exit("OpenStreetMap unavailable")
root=ET.fromstring(raw)
if root.tag!="osm": sys.exit("Unexpected OSM response")
def xy(n):
    return [round((float(n.get("lon"))-lon0)*111320*math.cos(math.radians(lat0)),2),round((lat0-float(n.get("lat")))*111132,2)]
def tags(e): return {t.get("k"):t.get("v") for t in e.findall("tag")}
nodes={n.get("id"):xy(n) for n in root.findall("node")}
features=[]
for w in root.findall("way"):
    t=tags(w); refs=[n.get("ref") for n in w.findall("nd")]
    if len(refs)<2 or any(r not in nodes for r in refs): continue
    closed=refs[0]==refs[-1]
    if closed and t.get("building") not in (None,"no"): kind="building"
    elif t.get("highway") in ("footway","path","pedestrian","steps","cycleway"): kind="path"
    elif t.get("highway") in ("primary","secondary","tertiary","residential","service","unclassified","living_street"): kind="road"
    elif closed and t.get("amenity")=="parking": kind="parking"
    elif closed and (t.get("leisure") in ("pitch","track","park") or t.get("landuse") in ("grass","recreation_ground") or t.get("natural")=="wood"): kind="green"
    else: continue
    features.append({"id":w.get("id"),"kind":kind,"points":[nodes[r] for r in refs],"tags":{k:v for k,v in t.items() if k in ("name","building","building:levels","height","roof:shape","roof:height","highway","surface","leisure","sport","landuse","natural","amenity")}})
for n in root.findall("node"):
    t=tags(n)
    if t.get("natural")=="tree": features.append({"id":n.get("id"),"kind":"tree","points":[nodes[n.get("id")]],"tags":{}})
count=sum(f["kind"]=="building" for f in features)
if count<10: sys.exit("Unexpectedly few buildings in OSM extract")
out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else "campus-data.json")
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps({"source":url,"attribution":"© OpenStreetMap contributors","origin":[lat0,lon0],"bbox":bbox,"features":features},separators=(",",":")))
print("Saved",len(features),"features,",count,"building footprints")

for f in features:
    if f['kind']=='building' and f['tags'].get('name'):
        print('Named footprint:',f['id'],f['tags']['name'])

# Fail the build if a landmark's known mapped footprint disappears.
landmarks = {
    "862174546": "Old Centre",
    "843198953": "Bingham Hall",
    "338925810": "Crounse Hall / Grace Doherty Library",
    "843198115": "Olin Hall",
    "338924410": "Roush Campus Center",
    "843198108": "Young Hall",
    "843198114": "Breckinridge Hall",
    "843198109": "Old Carnegie",
    "338924391": "Norton Center for the Arts",
}
actual = {str(f["id"]): f for f in features if f["kind"] == "building"}
missing = [name for id, name in landmarks.items() if id not in actual]
if missing:
    sys.exit("Landmark footprints missing: " + ", ".join(missing))
print("Verified all", len(landmarks), "landmark footprint IDs")
