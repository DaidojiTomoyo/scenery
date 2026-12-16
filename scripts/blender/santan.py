"""Build one Three Pools stone lantern in Blender. Dimensions in metres, Z=0 at the lake.

Reference for the pierced belly and stacked stone segments:
https://www.hzarchives.org.cn/info/6741
https://hznews.hangzhou.com.cn/chengshi/content/2018-09/24/content_7072403.htm
Photographic reference for the silhouette: https://hangchow.org/index.php/base/news_show/cid/12935
Run: blender --background --factory-startup --python-exit-code 1 --python scripts/blender/santan.py
"""
from math import atan2, asin, cos, exp, hypot, pi, sin, sqrt, tau
from pathlib import Path

import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
target = Path(__file__).resolve().parents[2] / "public" / "lake" / "santan.glb"
vertices, faces, colors = [], [], []
rng = np.random.default_rng(1729)


def vertex(x, y, z, shade=1):
    a = atan2(y, x)
    # Lichen, lime streaks, capillary darkening and the tide mark.
    streak = max(0, cos(11*a + .4*sin(z*9)) + .47*sin(a*27) - .91)
    bloom = max(0, sin(5*a + 10*z) + .37*cos(19*a + z*23) - .72)
    damp = max(0, min(1, (.19 - z + .029*sin(7*a)) * 7))
    shade *= (1 + .21*bloom + .32*streak - .53*damp) * rng.uniform(.955, 1.035)
    shade *= 1 - .25 * exp(-((z-.045)/.018)**2)
    colors.append((min(1, (.775-.08*damp)*shade), min(1, .758*shade), min(1, (.715-.12*damp)*shade), 1))
    vertices.append((x, y, z))
    return len(vertices) - 1


def bridge(low, high, reverse=False):
    for i in range(len(low)):
        f = (low[i-1], low[i], high[i], high[i-1])
        faces.append(f[::-1] if reverse else f)


def turn(profile, n=64, petals=0, center=(0, 0)):
    """Lathe a stone section with optional scalloped relief. Each row gives z,r,light,depth."""
    previous = None
    for z, r, light, *relief in profile:
        ring = []
        for i in range(n):
            a = tau*i/n
            petal = (.5-.5*cos(petals*a))**.55
            rad = r + (relief[0]*petal if relief else 0)
            tint = light * (.81+.19*petal if relief else 1)
            ring.append(vertex(center[0]+rad*cos(a), center[1]+rad*sin(a), z, tint))
        if previous is None:
            faces.append(tuple(reversed(ring)))
        else:
            bridge(previous, ring)
        previous = ring
    faces.append(tuple(previous))


# Chamfered circular foundation, nested plinth and carved lotus seat.
turn([(-.32,.592,.57),(-.04,.613,.68),(-.012,.638,.7),(.021,.65,.8),(.048,.65,.95),
      (.067,.635,1.04),(.069,.565,.96),(.069,.464,.62)],80)
turn([(.063,.393,.6),(.074,.421,.7),(.091,.434,.86),(.218,.434,.84),(.228,.427,1),
      (.235,.405,.97),(.237,.37,.61),(.246,.367,.62),(.262,.377,.94)],80)
turn([(.258,.374,.67),(.271,.386,.91),(.287,.383,.89,.009),(.318,.35,1,.029),
      (.342,.317,1.04,.019),(.352,.282,.81),(.355,.24,.58)],120,20)
turn([(.35,.235,.66),(.365,.247,.85),(.379,.239,.9),(.386,.216,.58),
      (.426,.218,.56),(.438,.25,.82),(.448,.254,.87),(.456,.246,.64)],64)

# Map five annular patches to an oblate spheroid. Join each outer carved lip to
# the inner shell with a tunnel. There is no dark disc hiding the apertures.
zc = .795
n = 48
circle = []
for i in range(n):
    side, k = divmod(i, n//4)
    u, v = 1, 8*k/n - 1
    for _ in range(side):
        u, v = -v, u
    a = atan2(v, u)
    circle.append((u, v, cos(a), sin(a), a))

for section in range(5):
    theta = section*tau/5

    def arc(radius, falloff, fraction=0, inner=False, relief=0, carving=0):
        result = []
        rx, rz = (.385, .334) if inner else (.46, .405)
        for u, v, ca, sa, a in circle:
            scallop = (.5+.5*cos(8*a))**1.7
            width = radius+carving*scallop
            angle = theta + (1-fraction)*asin(width*ca/rx) + fraction*u*pi/5
            h = (1-fraction)*width*sa + fraction*v*(.292 if inner else .35)
            rad = rx*sqrt(1-(h/rz)**2) + relief
            light = falloff*(.87+.13*scallop if carving else 1)
            light *= 1 - .42*(abs(h)/rz)**3
            result.append(vertex(rad*cos(angle), rad*sin(angle), zc+h, light))
        return result

    lip = arc(.087,.47,relief=.012)
    prev = lip
    for r, relief, light, flower in [
        (.092,.022,1.06,0),(.101,.023,1,0),(.107,.015,.73,0),(.113,.012,.66,.009),
        (.124,.02,.98,.022),(.138,.018,1.04,.024),(.148,.007,.79,.023),(.158,.001,.83,.02),
    ]:
        row = arc(r,light,relief=relief,carving=flower)
        bridge(prev,row,True)
        prev = row
    for i in range(1,10):
        row = arc(.166,.93,i/9,carving=(1-i/9)*.015)
        bridge(prev,row,True)
        prev = row
    outer = prev
    prev = arc(.087,.15,inner=True)
    bridge(lip,prev)
    for i in range(1,6):
        row = arc(.087,.11,i/5,inner=True)
        bridge(prev,row)
        prev = row
    # Close just the upper and lower ends. Adjacent sectors meet along meridians.
    for j in [n//4, 3*n//4]:
        for k in range(j,j+n//4):
            b = (k+1) % n
            faces.append((outer[b],outer[k],prev[k],prev[b]))

# Shallow umbrella-shaped stone cornices, with a hexagonal openwork lantern.
turn([(1.086,.252,.37),(1.115,.302,.52),(1.142,.39,.59),(1.152,.419,.85),
      (1.181,.421,.95),(1.191,.405,1.02),(1.203,.349,1),(1.233,.256,.91),
      (1.249,.232,.74),(1.255,.225,.64)],80)
turn([(1.25,.202,.6),(1.27,.224,.83,.01),(1.296,.233,.92,.014),
      (1.32,.227,.99,.013),(1.345,.214,.94,.008),(1.353,.195,.75)],96,16)
for i in range(6):
    a = i*tau/6
    turn([(1.347,.058,.66),(1.365,.055,.77),(1.37,.047,.68),
          (1.43,.047,.65),(1.45,.061,.47)],8,center=(.151*cos(a),.151*sin(a)))
turn([(1.441,.199,.43),(1.463,.306,.68),(1.473,.337,.73),(1.487,.343,.98),
      (1.508,.338,.95),(1.52,.308,1.01),(1.528,.25,1.03),(1.55,.177,.8)],64)
turn([(1.545,.137,.57),(1.567,.174,.8),(1.606,.192,.93),(1.649,.195,.95),
      (1.682,.18,.98),(1.705,.157,1.02),(1.729,.104,.86),(1.739,.088,.61),
      (1.752,.113,.8),(1.773,.139,.87),(1.797,.147,.91),(1.825,.143,.94),
      (1.85,.127,.94),(1.875,.091,.97),(1.895,.069,.93),(1.921,.054,.87),
      (1.966,.043,.9),(1.994,.039,.95),(2,.033,1)],48)

mesh = bpy.data.meshes.new("Pierced and carved stone")
mesh.from_pydata(vertices, [], faces)
mesh.update()
for p in mesh.polygons:
    p.use_smooth = True
color = mesh.color_attributes.new(name="Weathering",type="BYTE_COLOR",domain="POINT")
for data, rgb in zip(color.data, colors):
    data.color_srgb = rgb
uv = mesh.uv_layers.new(name="Stone")
# Box projection gives the horizontal mouldings the same grain size as the walls.
for polygon in mesh.polygons:
    axis = max(range(3),key=lambda i: abs(polygon.normal[i]))
    for loop in polygon.loop_indices:
        p = vertices[mesh.loops[loop].vertex_index]
        uv.data[loop].uv = (p[(axis+1)%3]*1.5, p[(axis+2)%3]*1.5)

# Seamless, multiscale limestone grain with mineral inclusions.
size = 512
grain = np.ones((size,size))*.62
for cells, strength in [(4,.035),(16,.042),(64,.045),(128,.049),(256,.055),(512,.12)]:
    noise = rng.normal(size=(cells,cells))
    for axis in range(2):
        t = np.arange(size)*cells/size
        f = np.mod(t,1).reshape((size,1) if axis==0 else (1,size))
        noise = np.take(noise,t.astype(int),axis=axis)*(1-f) + np.take(noise,(t.astype(int)+1)%cells,axis=axis)*f
    grain += strength*noise
grain[grain < .35] *= .51
image = bpy.data.images.new("Mineral patina",width=size,height=size,alpha=False)
rgba = np.ones((size,size,4),dtype=np.float32)
rgba[:,:,:3] = np.clip(grain[:,:,None],0,1)
image.pixels.foreach_set(rgba.ravel())
image.pack()
mat = bpy.data.materials.new("Timeworn limestone")
mat.use_nodes = True
nodes = mat.node_tree.nodes
shader = nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .91
texture = nodes.new("ShaderNodeTexImage")
texture.image = image
mat.node_tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
mesh.materials.append(mat)
obj = bpy.data.objects.new("Three Pools • stone lantern",mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.update()
mesh.calc_loop_triangles()
print("Triangles",len(mesh.loop_triangles),"Dimensions",tuple(obj.dimensions))
target.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", export_yup=True,
                          export_vertex_color="ACTIVE",export_animations=False,
                          export_image_format="JPEG",export_jpeg_quality=86,export_image_quality=86)
print("GLB bytes",target.stat().st_size)
