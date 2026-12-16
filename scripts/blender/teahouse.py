"""Generate the lakeside teahouse. Append -- --library for the standalone book pavilion."""

import math
import sys
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector


library = "--" in sys.argv and "--library" in sys.argv[sys.argv.index("--")+1:]
target = Path(__file__).resolve().parents[2] / "public" / "lake" / ("library.glb" if library else "teahouse.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(127)
vertices, faces, colors, curved = [], [], [], []
panes, silk = [], []
tile, crest, ash = 0x383E40, 0x575B59, 0x282927
lacquer, cedar, sill, dark = 0x713C29, 0x915439, 0x4C2B21, 0x301F19
lime, granite, step, brass = 0xE6E0CC, 0x918D81, 0xBEB9A9, 0xD4AB66


def frame(x=0, y=0, side=0):
    """Work left-to-right facing the wall, with local Y going indoors."""
    global ox, oy, u, v
    ox, oy = x, y
    u, v = [(1, 0), (0, 1), (-1, 0), (0, -1)][side]


def vertex(p, color, shade=1.0):
    x, y, z = p
    vertices.append((ox + x*u - y*v + (3.5 if library else 0), oy + x*v + y*u, z))
    colors.append(tuple(min(1, ((color >> n) & 255) * shade / 255) for n in (16, 8, 0)) + (1.0,))
    return len(vertices) - 1


def face(*indices, smooth=False):
    if smooth:
        curved.append(len(faces))
    faces.append(indices)


def box(x, y, z, w, d, h, color, shade=1):
    i = len(vertices)
    tint = rng.uniform(.945, 1.045) * shade
    for c in (-1, 1):
        for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            vertex((x + a*w/2, y + b*d/2, z + c*h/2), color, tint * (.88 if c < 0 else 1))
    face(i+3, i+2, i+1, i)
    face(i+4, i+5, i+6, i+7)
    for a in range(4):
        b = (a+1) % 4
        face(i+a, i+b, i+b+4, i+a+4)


def line(points, radius, color, sides=6):
    """Sweep a curved wooden member or a ceramic ridge with joined segments."""
    points = [Vector(p) for p in points]
    tangent = (points[1]-points[0]).normalized()
    axis = tangent.orthogonal().normalized()
    for i, p in enumerate(points):
        tangent = (points[min(i+1, len(points)-1)] - points[max(i-1, 0)]).normalized()
        axis = (axis - tangent * axis.dot(tangent)).normalized()
        other = tangent.cross(axis)
        start = len(vertices)
        for j in range(sides):
            a = math.tau*j/sides
            vertex(p + radius*(axis*math.cos(a) + other*math.sin(a)), color)
        if not i:
            face(*reversed(range(start, start+sides)))
        else:
            for j in range(sides):
                a, b = start+j, start+(j+1) % sides
                face(a-sides, b-sides, b, a, smooth=True)
    face(*range(start, start+sides))


def turn(x, y, profile, color, n=12):
    """Lathed columns, objects and ribbed silk lanterns."""
    for i, (z, r) in enumerate(profile):
        k = len(vertices)
        for j in range(n):
            a = math.tau*j/n
            tint = (.82 if j % 2 else 1.1) if color == 0xE0381E else 1
            vertex((x + r*math.cos(a), y + r*math.sin(a), z), color, tint)
        if not i:
            face(*reversed(range(k, k+n)))
        else:
            for j in range(n):
                a, b = k+j, k+(j+1) % n
                face(a-n, b-n, b, a, smooth=True)
    face(*range(k, k+n))


def lantern(x, y, z):
    line([(x, y, z), (x, y, z-.24)], .018, dark)
    turn(x, y, [(z-.94,.102), (z-.90,.104), (z-.86,.09), (z-.22,.09), (z-.19,.11)], brass)
    start = len(faces)
    turn(x, y, [(z-h,r) for h,r in [(.89,.116),(.85,.18),(.74,.241),(.55,.26),
                                     (.38,.241),(.26,.18),(.23,.116)]], 0xE0381E, 24)
    silk.extend(range(start,len(faces)))
    turn(x, y, [(z-1.16,.034), (z-.98,.016), (z-.94,.038)], 0x991E12, 8)


def sides(x, y, w, d):
    for i in range(4):
        frame(x, y, i)
        yield i, w, d
        w, d = d, w


def roof(x, y, w, d, z, h, iw, depth, kick, rows):
    """Continuous swept hip roof. Water channels radiate from the ridge to the drip edge."""
    for side, half, run in sides(x, y, w, d):
        inner, rear = (iw, depth) if side % 2 == 0 else (depth, iw)

        def slope(s, t, up=0):
            rise = h * (.39*t + .61*t*t)
            corner = kick * abs(s)**5 * ((1-t)**1.55 + .12*t**4)
            return (s*(half+(inner-half)*t), -run+(run-rear)*t, z+rise+corner+up)

        # Roll tiles share vertices between rows, including their baked highlights.
        n = round(half*2 / .218)
        shades = [rng.uniform(.91,1.09) for _ in range(n+1)]
        width = n*3 + 1
        for j in range(rows+1):
            t = j / rows
            for k in range(width):
                s = k/(width-1)*2-1
                rib = k % 3 == 0
                shade = shades[k//3] * (1.25 if rib else .88) * (1-.13*t)
                idx = vertex(slope(s,t,.047 * (1-.7*t) if rib else 0), tile, shade)
                if j and k:
                    face(idx-width-1,idx-width,idx,idx-1,smooth=True)

        # Layered eave fascias and a dark underside, visible from the jetty.
        for k in range(n+1):
            s = k/n*2-1
            a = vertex(slope(s,0,.035), crest)
            b = vertex(slope(s,0,-.105), ash)
            c = vertex(slope(s,0,-.19), cedar,.83)
            if k:
                face(b-3,b,a,a-3)
                face(c-3,c,b,b-3)
        # Follow the concave roof section. A single straight soffit would cut
        # through the tile courses between eave and ridge.
        for j in range(5):
            for k in range(17):
                idx = vertex(slope(k/8-1,j/4,-.19),dark,.73)
                if j and k:
                    face(idx-18,idx-1,idx,idx-17,smooth=True)
        hip = [slope(1,t/rows,.07) for t in range(rows+1)]
        tip = Vector(hip[0])
        hip.insert(0, tip + Vector((.11,-.11,.115)))
        hip.insert(0, tip + Vector((.17,-.17,.31)))
        line(hip, .107, crest, 8)
        line([slope(k/16,0,-.104) for k in range(-16,17)], .04, sill)
    frame(x,y)
    if depth < .2:
        box(0,0,z+h+.04,2*iw+.12,.33,.25,crest)
        box(0,0,z+h+.195,2*iw+.21,.26,.095,ash)
        for sign in [-1,1]:
            line([(sign*(iw+a),0,z+h+b) for a,b in
                  [(-.58,.19),(-.21,.23),(.07,.33),(.22,.49),(.27,.72)]], .115, crest, 8)
            line([(sign*(iw+a),0,z+h+b) for a,b in
                  [(-.38,.15),(-.04,.46),(.26,.53),(.44,.48)]], .062, ash, 8)


def panel(x, y, base, width, door, bright):
    """Recessed timber lattice with a band of small rectangular transoms."""
    b = base + (.13 if door else .78)
    top = base + 2.59
    depth = top-b
    glass = rng.choice([0x927352, 0x766146, 0xAC9163]) if bright else rng.choice([0x353C39,0x263535,0x344242])
    box(x,y,(b+top)/2,width,.075,depth,sill)
    start = len(faces)
    box(x,y-.045,(b+top)/2,width-.115,.028,depth-.12,glass)
    if bright:
        panes.extend(range(start,len(faces)))
    for m in range(1,6):
        box(x+width*(m/6-.5),y-.075,(b+top)/2,.057 if m==3 else .028,.058,depth,cedar,.82)
    for t in (b+.09,b+.33,top-.4,top-.11):
        box(x,y-.087,t,width,.062,.039,lacquer)
    box(x,y-.095,b,width+.13,.18,.103,sill)
    if door:
        for sign in [-1,1]:
            box(x+sign*width*.25,y-.115,b+.36,width*.465,.069,.68,lacquer)
            box(x+sign*width*.25,y-.159,b+.36,width*.37,.035,.51,sill)
            box(x+sign*.092,y-.136,b+1,.047,.085,.155,brass)


def gallery(x, y, w, d, base, bays, upper=False, wing=False):
    frame(x,y)
    wall_w, wall_d = w-1, d-1
    box(0,0,base+1.44,wall_w*2,wall_d*2,2.88,lime,.92 if wing else .87)
    for side, half, run in sides(x,y,w,d):
        n = bays if side % 2 == 0 else 3
        pitch = half*2/n
        face_y = -run + .96
        # Veranda posts cast onto the plaster and recessed windows behind them.
        for i in range(n):
            px = (i+.5)*pitch-half
            door = side % 2 == 0 and i == n//2 and not upper
            if side % 2 and i != 1:
                continue
            if wing and side==3:
                continue
            width = min((half-1)*2/n*.88,1.93)
            center = px*(half-1)/half
            bright = i % 2 == int(upper) if library else (i+side+int(upper))%4==1
            panel(center,face_y,base,width,door,bright)
            if upper:
                box(center+width*.54,face_y-.04,base+1.41,.10,.13,2.82,sill)
        box(0,face_y,base+.22,2*half-1.88,.17,.34,granite if not upper else sill)
        box(0,face_y,base+2.77,2*half-1.85,.23,.21,dark)
        box(0,-run,base+2.87,half*2+.56,.23,.26,sill)
        box(0,-run,base+2.685,half*2+.42,.18,.087,cedar)
        for i in range(n):
            px = i*pitch-half
            turn(px,-run,[(base,.19),(base+.14,.20),(base+.235,.147)],granite)
            turn(px,-run,[(base+.18,.127),(base+2.97,.104)],lacquer)
            box(px,-run,base+2.66,.32,.31,.14,lacquer)
            box(px,-run,base+2.82,.55,.50,.14,cedar)
            box(px,-run,base+3.03,.70,.76,.19,dark)
            # Paired knee braces, following the bay rhythm at both ends.
            for anchor, s in [(px,1), (px+pitch,-1)]:
                line([(anchor+s*.11,-run,base+2.29),(anchor+s*.33,-run,base+2.56),
                      (anchor+s*.65,-run,base+2.69)],.073,sill,5)
        if not upper:
            continue
        for level, width, color in [(.14,.14,sill),(.32,.062,lacquer),(.79,.058,sill),(.944,.116,cedar)]:
            box(0,-run-.04,base+level,2*half+.14,.116,width,color)
        for j in range(n):
            left = j*pitch-half
            for k in range(1,8):
                box(left+pitch*k/8,-run-.05,base+.536,.054,.077,.787 if k%2==0 else .473,lacquer)
            for k in (1,3,5,7):
                box(left+pitch*k/8,-run-.104,base+.56,pitch*.20,.043,.053,cedar)


def plaque(x,y,z,side=0):
    """Gold brush strokes of 茶, on a framed lacquer sign."""
    frame(x,y,side)
    box(0,0,z,1.66,.122,.73,cedar)
    box(0,-.067,z,1.55,.04,.635,brass)
    box(0,-.095,z,1.50,.042,.591,0x231A17)
    if library:
        return
    strokes = [
        [(-.21,.15),(.20,.17)], [(-.103,.225),(-.072,.096)], [(.112,.229),(.08,.097)],
        [(.014,.115),(-.063,.048),(-.211,-.032)], [(.008,.096),(.087,.038),(.212,-.009)],
        [(-.143,-.062),(.138,-.041)], [(0,.025),(.004,-.196),(-.025,-.166)],
        [(-.066,-.094),(-.163,-.17)], [(.061,-.09),(.158,-.163)]
    ]
    for stroke in strokes:
        line([(a*1.2,-.13,z+b*1.12) for a,b in stroke],.017,brass)
    for s in (-1,1):
        line([(s*.325,-.13,z),(s*.63,-.13,z)],.012,brass)


def plinth(x,y,w,d):
    frame(x,y)
    box(0,0,.21,2*w,2*d,.42,granite)
    box(0,0,.445,2*w+.17,2*d+.17,.145,step)
    for s in [-1,1]:
        for j in range(3):
            height=(j+1)*.13
            box(0,s*(d+.755-.31*j),height/2,3.25-.16*j,.33,height,step)


# Main hall and its wraparound balcony.
plinth(-3.5,0,6.71,4.47)
gallery(-3.5,0,6.13,3.83,.5175,5)
frame(-3.5,0)
box(0,0,3.70,12.86,8.11,.59,dark)
box(0,0,4.083,12.63,7.89,.20,cedar)
roof(-3.5,0,7.42,5.09,3.58,.54,6.18,3.81,.51,3)
gallery(-3.5,0,5.98,3.61,4.183,5,upper=True)
frame(-3.5,0)
box(0,0,7.29,12.63,7.91,.38,dark)
roof(-3.5,0,7.39,5.07,7.23,2.55,3.06,.09,.89,7)
plaque(-3.5,-3.975,3.32)
if library:
    plaque(-3.5,3.975,3.32,2)
frame(-3.5,0)
for dx in (-3.60,-1.59,1.59,3.60):
    lantern(dx,-4.03,3.18)
    if library:
        lantern(dx,4.03,3.18)
for dx in (-4.9,4.9):
    lantern(dx,-3.8,6.86)
    lantern(dx,3.8,6.86)

# Set the tea room back to leave an open corner between the two terraces.
if not library:
    plinth(7.02,.91,3.91,3.49)
    gallery(7.02,.91,3.52,3.09,.5175,3,wing=True)
    frame(7.02,.91)
    box(0,0,3.56,7.31,6.47,.31,dark)
    roof(7.02,.91,4.41,4.17,3.58,1.89,1.07,.09,.65,6)
    frame(7.02,.91)
    for dx in [-1.5,1.5]:
        lantern(dx,-3.27,3.19)
    for dx in [-2.3,2.3]:
        turn(dx,-2.66,[(.52,.27),(.62,.16),(1.13,.104),(1.2,.37),(1.27,.38)],cedar)
        turn(dx,-2.66,[(1.27,.026),(1.34,.046)],lime,8)
        for s in [-1,1]:
            turn(dx+s*.58,-2.68,[(.52,.17),(.74,.12),(.88,.195),(.95,.192)],sill,8)

mesh = bpy.data.meshes.new("Lakeside timber, plaster and slate")
mesh.from_pydata(vertices, [], faces)
mesh.update()
for index in curved:
    mesh.polygons[index].use_smooth = True
attr = mesh.color_attributes.new(name="Color",type="BYTE_COLOR",domain="POINT")
for item, color in zip(attr.data, colors):
    item.color_srgb = color
material = bpy.data.materials.new("Pigmented timber and masonry")
material.diffuse_color = (1,1,1,1)
material.roughness = .82
shader = material.node_tree.nodes.get("Principled BSDF")
if shader:
    shader.inputs["Base Color"].default_value = (1,1,1,1)
    shader.inputs["Roughness"].default_value = .82
mesh.materials.append(material)
if library:
    for name, indices in [("LibraryWindows",panes),("LibraryLanterns",silk)]:
        part = material.copy()
        part.name = name
        mesh.materials.append(part)
        for index in indices:
            mesh.polygons[index].material_index = len(mesh.materials)-1
building = bpy.data.objects.new("Imperial library" if library else "West Lake teahouse",mesh)
bpy.context.collection.objects.link(building)
bpy.context.view_layer.update()
mesh.calc_loop_triangles()
print("Dimensions", tuple(building.dimensions), "Triangles", len(mesh.loop_triangles))
target.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", export_yup=True,
                          export_vertex_color="ACTIVE", export_animations=False)
print("GLB bytes",target.stat().st_size)
