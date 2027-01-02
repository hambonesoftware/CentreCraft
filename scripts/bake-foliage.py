"""Model four leafy twig clusters in Blender and render them as cut-out cards.

Output: textures/foliage.webp, 2 x 2 cards: broad leaves, oak leaves, a looser
broad-leaf spray, and small hedge leaves. Trees and hedges are made of these.
Run: blender -b --python scripts/bake-foliage.py
"""
import bpy, math, random, os
from mathutils import Vector, Matrix
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
random.seed(1819)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

OVATE = [(0, 0), (.06, .13), (.16, .25), (.32, .33), (.50, .32), (.68, .24), (.84, .12), (1, 0)]
OAK = [(0, .02), (.12, .08), (.19, .20), (.25, .21), (.30, .13), (.38, .28), (.45, .30), (.50, .18), (.58, .33), (.66, .34), (.72, .20), (.80, .25), (.88, .20), (.95, .10), (1, 0)]
SMALL = [(0, 0), (.08, .20), (.25, .34), (.48, .38), (.72, .31), (.90, .17), (1, 0)]


def leaf(outline, length):
    """Two halves folded along the midrib, arched toward the tip."""
    verts, faces = [], []
    for s in (1, -1):
        base = len(verts)
        for t, w in outline:
            arch = -.16 * t * t
            verts.append(Vector((t, 0, arch)) * length)
            verts.append(Vector((t, s * w, arch + .30 * w)) * length)
        for i in range(len(outline) - 1):
            a = base + 2 * i
            faces.append((a, a + 2, a + 3, a + 1) if s > 0 else (a, a + 1, a + 3, a + 2))
    return verts, faces


def material(name, rgb, vein=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); mix = nt.nodes.new('ShaderNodeMixShader')
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse'); tra = nt.nodes.new('ShaderNodeBsdfTranslucent')
    dif.inputs[0].default_value = (*rgb, 1); tra.inputs[0].default_value = (rgb[0] * 1.3, rgb[1] * 1.25, rgb[2] * .6, 1)
    mix.inputs[0].default_value = .32
    nt.links.new(dif.outputs[0], mix.inputs[1]); nt.links.new(tra.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0])
    return m


greens = [material('leaf%d' % i, c) for i, c in enumerate([
    (.048, .112, .022), (.085, .185, .030), (.125, .240, .042), (.175, .300, .058), (.235, .365, .082), (.270, .330, .080)])]
wood = material('twig', (.13, .095, .06))


def cluster(cx, cy, outline, size, count, spread, twigs, gaps=-.1):
    verts, faces, mats = [], [], []

    def put(vs, fs, m, M):
        b = len(verts); verts.extend(M @ v for v in vs); faces.extend(tuple(b + i for i in f) for f in fs); mats.extend([m] * len(fs))

    def stick(a, b, r):
        d = (b - a); q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        vs = [Vector((r * k * math.cos(i * 2.094), r * k * math.sin(i * 2.094), z)) for z, k in ((0, 1), (d.length, .6)) for i in range(3)]
        put(vs, [(i, (i + 1) % 3, 3 + (i + 1) % 3, 3 + i) for i in range(3)], len(greens), Matrix.Translation(a) @ q)

    ends = []
    for i in range(twigs):                      # twigs fan out from the middle of the card
        a = 6.283 * (i + random.random() * .7) / twigs
        r = spread * (.55 + .42 * random.random())
        tip = Vector((math.cos(a) * r, math.sin(a) * r, .12 + .25 * random.random()))
        mid = tip * .5 + Vector((random.uniform(-.07, .07), random.uniform(-.07, .07), .07))
        stick(Vector((0, 0, 0)), mid, .010); stick(mid, tip, .007); ends.append((mid, tip))
    for i in range(count):
        # Even over the card, with gaps, so that a spray never melts into one big leaf
        r, a = spread * math.sqrt(random.uniform(.02, 1)), random.random() * 6.283
        p = Vector((math.cos(a) * r, math.sin(a) * r, random.uniform(.02, .30)))
        if (math.sin(p.x * 31 + cx * 9) * math.sin(p.y * 29 + cy * 7) + random.gauss(0, .35)) < gaps: continue
        out = math.atan2(p.y, p.x) + random.gauss(0, .8)
        M = Matrix.Translation(p) @ Matrix.Rotation(out, 4, 'Z') @ Matrix.Rotation(random.gauss(.28, .38), 4, 'Y') @ Matrix.Rotation(random.gauss(0, .5), 4, 'X')
        vs, fs = leaf(outline, size * random.uniform(.72, 1.18))
        reach = max(max(abs((M @ v).x), abs((M @ v).y)) for v in vs)
        if reach > .485: M = Matrix.Translation(-p * ((reach - .480) / max(.05, p.to_2d().length))) @ M
        if max(max(abs((M @ v).x), abs((M @ v).y)) for v in vs) > .495: continue
        put(vs, fs, random.choices(range(len(greens)), [2, 3, 4, 3, 2, .8])[0], M)
    me = bpy.data.meshes.new('cluster'); me.from_pydata([v + Vector((cx, cy, 0)) for v in verts], [], faces)
    for m in greens + [wood]: me.materials.append(m)
    me.polygons.foreach_set('material_index', mats)
    me.polygons.foreach_set('use_smooth', [True] * len(mats))
    scene.collection.objects.link(bpy.data.objects.new('cluster', me))


cluster(-.5, .5, OVATE, .084, 250, .46, 13)
cluster(.5, .5, OAK, .100, 215, .46, 13)
cluster(-.5, -.5, OVATE, .070, 330, .46, 14, .05)
cluster(.5, -.5, SMALL, .058, 900, .46, 17, -.45)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2
cam.location = (0, 0, 5); scene.collection.objects.link(cam); scene.camera = cam
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); world.node_tree.nodes['Background'].inputs[1].default_value = .95
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 1.5; sun.data.angle = .6
sun.rotation_euler = (.35, .25, 0); scene.collection.objects.link(sun)
r = scene.render; r.engine = 'CYCLES'; scene.cycles.samples = 40; scene.cycles.use_denoising = False
r.image_settings.quality = 88; r.film_transparent = True; r.resolution_x = r.resolution_y = 1024; r.image_settings.file_format = 'WEBP'; r.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
r.filepath = os.path.join(here, 'textures', 'foliage.webp')
bpy.ops.render.render(write_still=True)
print('FOLIAGE', r.filepath)
