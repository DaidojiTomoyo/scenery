"""Generate the Pinghu Qiuyue stele pavilion, front at Blender -Y (Three.js +Z).

blender -b --factory-startup --python-exit-code 1 --python scripts/blender/imperial.py

Photographic reference: https://z.hangzhou.com.cn/2021/syjy/content/content_8344501.html
Site description: https://z.hangzhou.com.cn/011xhsy/content/2011-06/21/content_3773065.htm
The proportions have been scaled for this promenade. The lamps are interpretive.
"""
from math import sin, cos, tau
from pathlib import Path
from random import Random

import bpy
import numpy as np
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
target = Path(__file__).resolve().parents[2] / "public" / "lake" / "imperial.glb"
random = Random(481)
vermilion, rosewood, beam, deep = 0xAD4E34, 0x773C29, 0x8A422F, 0x46291E
slate, tile, ridge, bronze = 0x414644, 0x5F635E, 0x747571, 0xB79655
stone, lime, granite, basalt = 0xA7A495, 0xDBCEB1, 0x8C897D, 0x3E4141
silk = 0xEA4627
sides = [(1, 0), (0, 1), (-1, 0), (0, -1)]


def patina():
    """Multiscale, periodic mottling. Stretch the same grain along the wood fibres."""
    size = 512
    rng = np.random.default_rng(3371)
    light = np.full((size, size), .867)
    for count, weight in [(4,.037), (9,.028), (32,.04), (96,.05), (512,.059)]:
        noise = rng.normal(size=(count, count))
        coords = np.arange(size, dtype=float)*count/size
        cell = coords.astype(int)
        for axis in (0, 1):
            frac = (coords-cell).reshape((-1, 1) if axis == 0 else (1, -1))
            noise = np.take(noise, cell, axis)*(1-frac) + np.take(noise, (cell+1)%count, axis)*frac
        light += weight*noise
    light[light < .65] *= .68
    image = bpy.data.images.new("Weather marks", width=size, height=size, alpha=False)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(light[:, :, None], .25, 1)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


class Parts:
    def __init__(self):
        self.points, self.colors, self.faces = [], [], []
        self.smooth, self.grain = [], []
        self.side = 0
        self.wood = False

    def vertex(self, p, tint, light=1):
        x, y, z = p
        c, s = sides[self.side]
        self.points.append((x*c-y*s, x*s+y*c, z))
        self.colors.append(tuple(min(1, light*((tint >> n) & 255)/255) for n in (16, 8, 0))+(1,))
        return len(self.points)-1

    def polygon(self, *indices, smooth=False):
        if smooth:
            self.smooth.append(len(self.faces))
        self.grain.append(self.wood)
        self.faces.append(indices)

    def box(self, x, y, z, w, d, h, tint, shade=1):
        light = shade*random.uniform(.95, 1.05)
        start = len(self.points)
        for sign in (-1, 1):
            for a, b in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                self.vertex((x+a*w/2, y+b*d/2, z+sign*h/2), tint, light*(.86 if sign < 0 else 1))
        self.polygon(*reversed(range(start, start+4)))
        self.polygon(*range(start+4, start+8))
        self.join(start, 4, smooth=False)

    def join(self, start, count, smooth=True):
        for i in range(count):
            a, b = start+i, start+(i+1)%count
            self.polygon(a, b, b+count, a+count, smooth=smooth)

    def lathe(self, x, y, profile, tint, count=16):
        for i, (z, r, shade) in enumerate(profile):
            start = len(self.points)
            for j in range(count):
                a = tau*j/count
                pleat = (.025 if j%2 else 0) if tint == silk else 0
                self.vertex((x+(r-pleat)*cos(a), y+(r-pleat)*sin(a), z), tint,
                            shade*(.78 if pleat else 1))
            if not i:
                self.polygon(*reversed(range(start, start+count)))
            else:
                self.join(start-count, count)
        self.polygon(*range(start, start+count))

    def sweep(self, points, radius, tint, count=6):
        """Bend a ridge, ornamental scroll or fascia along a sampled curve."""
        path = list(map(Vector, points))
        u = (path[1]-path[0]).orthogonal().normalized()
        for i, center in enumerate(path):
            axis = (path[min(len(path)-1, i+1)]-path[max(i-1,0)]).normalized()
            u = (u - axis*axis.dot(u)).normalized()
            v = axis.cross(u)
            start = len(self.points)
            for k in range(count):
                a = (k+.5)*tau/count
                self.vertex(center + radius*(u*cos(a)+v*sin(a)), tint)
            if i:
                self.join(start-count, count, count>4)
            else:
                self.polygon(*reversed(range(start,start+count)))
        self.polygon(*range(start,start+count))

    def build(self, name, texture=None):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()
        for i in self.smooth:
            mesh.polygons[i].use_smooth = True
        color = mesh.color_attributes.new(name="Patina", type="BYTE_COLOR", domain="POINT")
        for data, rgb in zip(color.data, self.colors):
            data.color_srgb = rgb
        mat = bpy.data.materials.new(name)
        shader = mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (1,1,1,1)
        shader.inputs["Roughness"].default_value = .83
        if texture:
            uv = mesh.uv_layers.new(name="Grain")
            for p in mesh.polygons:
                i = max(range(3), key=lambda k: abs(p.normal[k]))
                a, b = (i+1)%3, (i+2)%3
                for corner in p.loop_indices:
                    xyz = self.points[mesh.loops[corner].vertex_index]
                    u, v = xyz[a], xyz[b]
                    if self.grain[p.index]:
                        u *= .36 if a==2 else 1.75
                        v *= .36 if b==2 else 1.75
                    else:
                        u, v = u*.84, v*.84
                    uv.data[corner].uv = (u, v)
            node = mat.node_tree.nodes.new("ShaderNodeTexImage")
            node.image = texture
            mat.node_tree.links.new(node.outputs["Color"], shader.inputs["Base Color"])
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mesh.calc_loop_triangles()
        print(name, "triangles", len(mesh.loop_triangles))


pavilion, lights = Parts(), Parts()
box, lathe, sweep = pavilion.box, pavilion.lathe, pavilion.sweep

# Stone paving with dressed edges, then the stepped foot, dark slab and carved crown.
box(0,0,.037,5.12,5.12,.074,granite)
for i in range(-3,4):
    for j in range(-3,4):
        shadow = min(1, .69 + .102*(abs(i)+abs(j)))
        box(i*.73,j*.73,.088,.725,.725,.044,stone,shadow)
for z,w,d,h,tint in [
    (.18,1.81,1.01,.14,granite),(.277,1.72,.94,.054,lime),
    (.393,1.54,.80,.178,stone),(.509,1.65,.92,.054,granite),
    (.591,1.78,.99,.11,lime),(.678,1.35,.61,.064,granite),
    (1.66,1.07,.46,1.90,basalt),(2.64,1.13,.536,.06,granite),
    (2.70,1.22,.615,.06,stone),(2.844,1.15,.566,.228,stone),
    (2.988,1.06,.52,.06,stone),(3.057,.86,.443,.078,lime),
    (3.122,.622,.39,.052,stone),(3.177,.33,.34,.058,stone)]:
    box(0,0,z,w,d,h,tint)

# Both faces are left flat for a paired inscription at z=±.235 in glTF.
for sign in (-1,1):
    for x in (-.476,.476):
        box(x,.231*sign,1.66,.019,.005,1.83,0x727065)
    for z in (.75,2.57):
        box(0,.231*sign,z,.97,.005,.015,0x727065)
    for side in (-1,1):
        scroll = [(side*x,.29*sign,z) for x,z in [
            (.43,2.802),(.492,2.836),(.44,2.902),(.323,2.875),(.296,2.806),
            (.173,2.835),(.116,2.937),(.161,2.984),(.215,2.948)]]
        sweep(scroll,.031,lime)
    for i in range(10):
        x = (i-4.5)*.147
        sweep([(x-.055,.408*sign,.371),(x,.408*sign,.445),(x+.055,.408*sign,.371)],.018,lime)

# Four round columns, low stone shoes and upper collars.
for side in range(4):
    pavilion.side = side
    lathe(-2.12,-2.12,[(.11,.285,.71),(.133,.312,.84),(.196,.312,.94),
                         (.236,.263,.95),(.251,.248,.82),(.28,.248,.72),
                         (.327,.274,1.02),(.367,.205,.96),(.391,.179,.72)],lime,24)
    pavilion.wood = True
    lathe(-2.12,-2.12,[(.38,.154,.57),(.5,.159,.84),(1.05,.163,1.08),
                         (2.44,.157,1.02),(3.1,.152,.79),(3.75,.152,.5)],vermilion,24)
    for h in (.439, 2.914, 3.226):
        lathe(-2.12,-2.12,[(h,.161,.77),(h+.029,.163,.94)],bronze,20)
    for h,d,w,c in [(3.22,.187,.195,rosewood),(3.32,.205,.047,deep),
                    (3.47,.207,.245,beam),(3.63,.25,.073,rosewood)]:
        box(0,-2.12,h,4.59,d,w,c)
    box(0,-2.229,3.47,4.23,.029,.175,0x395A55)
    for h in (3.392,3.548):
        box(0,-2.249,h,4.20,.019,.015,bronze)
    # Painted lozenges and bent timber braces underneath the tie beams.
    for i in range(11):
        x = (i-5)*.349
        sweep([(x+dx,-2.254,3.47+dz) for dx,dz in [
            (-.165,0),(0,.067),(.165,0),(0,-.067),(-.165,0)]],.013,bronze,4)
    for sign in (-1,1):
        sweep([(sign*x,-2.12,h) for x,h in [
            (2.06,2.713),(1.927,2.793),(1.862,2.953),(1.708,3.053),(1.403,3.186)]],.108,rosewood,6)
        sweep([(sign*x,-2.151,h) for x,h in [
            (1.969,2.855),(1.809,2.835),(1.747,2.919),(1.786,2.984),
            (1.885,3.018),(1.911,3.16)]],.038,beam)
    for z,w,d,h,c in [(3.02,.326,.37,.189,beam),(3.159,.46,.42,.124,rosewood),
                       (3.676,.59,.49,.11,beam),(3.804,.83,.68,.15,rosewood)]:
        box(-2.12,-2.12,z,w,d,h,c)
    pavilion.wood = False

# The front couplet boards and two silk lamps are centred on the public side.
pavilion.side = 0
for sign in (-1,1):
    box(sign*2.12,-2.28,1.59,.237,.08,2.313,0x5D3225)
    for dx in (-.108,.108):
        box(sign*2.12+dx,-2.322,1.59,.009,.009,2.27,bronze)
    x, y = sign*1.42,-2.15
    lathe(x,y,[(2.53,.092,.87),(2.59,.104,.94),(3.07,.104,.93),(3.131,.085,.81)],bronze,16)
    lights.lathe(x,y,[(2.568,.112,.67),(2.619,.168,.96),(2.707,.203,1.02),
                      (2.83,.215,1.1),(2.953,.203,1.02),(3.041,.168,.96),
                      (3.092,.112,.67)],silk,32)
    lathe(x,y,[(2.277,.04,.86),(2.466,.021,.99),(2.507,.039,.89),(2.543,.024,.73)],0xAD261B)

# Single pyramidal roof. The eaves flatten at mid-span then kick up at the hips.
for side in range(4):
    pavilion.side = side

    def surface(s, t, up=0):
        run = 3.47-3.404*t
        lift = .79*abs(s)**4*(1-t)**2.1
        return (s*run, -run, 3.91+1.786*(.25*t+.75*t**2)+lift+up)

    channels, rows = 32, 10
    stride = channels*3 + 1
    shades = [random.uniform(.91,1.12) for _ in range(channels+1)]
    for j in range(rows+1):
        t = j/rows
        for k in range(stride):
            s = k/(stride-1)*2-1
            rib = k%3 == 0
            bump = .049*(1-t*.91) if rib else 0
            color = ridge if rib else tile
            shade = shades[k//3]*(.92 if rib else .85)*random.uniform(.935,1.07)
            a = pavilion.vertex(surface(s,t,bump),color,shade)
            if j and k:
                pavilion.polygon(a-stride-1,a-stride,a,a-1,smooth=True)
    previous = None
    for i in range(channels+1):
        s = 2*i/channels-1
        a = pavilion.vertex(surface(s,0,.029),ridge)
        b = pavilion.vertex(surface(s,0,-.098),slate,.76)
        c = pavilion.vertex(surface(s,0,-.193),beam,.91)
        if previous:
            pa,pb,pc = previous
            pavilion.polygon(pb,b,a,pa)
            pavilion.polygon(pc,c,b,pb)
        previous = a,b,c
        # Terracotta end discs along the rain channels.
        x, y, z = surface(s,0,-.019)
        start = len(pavilion.points)
        for k in range(8):
            t = tau*k/8
            pavilion.vertex((x+.079*cos(t),y-.012,z+.073*sin(t)), tile,1+.18*sin(t))
        pavilion.polygon(*range(start,start+8))
    for j in range(7):
        for k in range(25):
            a = pavilion.vertex(surface(k/12-1,j/6,-.19),deep,.81+.055*(k%2))
            if j and k:
                pavilion.polygon(a-26,a-1,a,a-25,smooth=True)
    for k in range(-7,8):
        sweep([surface(k/8,j/12,-.192) for j in range(6)],.049,rosewood,4)
    hip = [surface(1,k/10,.073) for k in range(11)]
    tip = Vector(hip[0])
    hip.insert(0,tip+Vector((.104,-.104,.151)))
    hip.insert(0,tip+Vector((.149,-.149,.353)))
    sweep(hip,.104,ridge,8)
    sweep([(x,y,z+.096) for x,y,z in hip],.033,slate)
    sweep([surface(1,j/10,-.203) for j in range(7)],.095,rosewood,4)
    # Stacked blocks connect the purlins to the undersides of the corner rafters.
    for v,h in [(3.875,.91),(4.023,.719),(4.17,.484)]:
        box(-2.12,-2.12,v,h,h,.162,rosewood)
    box(0,-2.025,3.80,4.425,.37,.29,deep)
    box(0,-1.638,3.998,3.472,.143,.191,beam)
    box(0,-1.21,4.228,2.56,.186,.227,deep)

pavilion.side = 0
lathe(0,0,[(5.56,.207,.79),(5.684,.262,.87),(5.764,.29,.93),(5.817,.198,.95),
           (5.857,.119,.81),(5.936,.154,1.04),(6.036,.152,1.07),(6.158,.068,.96),
           (6.28,.016,.88)],ridge,24)
lathe(0,0,[(5.831,.163,.81),(5.869,.146,.9)],bronze,24)
pavilion.build("Imperial stele pavilion", patina())
lights.build("silk")
bpy.context.view_layer.update()
print("Pavilion dimensions", tuple(bpy.data.objects["Imperial stele pavilion"].dimensions))
target.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",export_yup=True,
                          export_vertex_color="ACTIVE",export_animations=False,
                          export_image_format="JPEG",export_image_quality=82,export_jpeg_quality=82)
print("GLB bytes",target.stat().st_size)
