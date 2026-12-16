"""Build a pierced Jiangnan garden wall. Run with Blender --background --factory-startup."""
from math import asin, cos, exp, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

import bpy
import numpy as np
from mathutils import Vector


bpy.ops.wm.read_factory_settings(use_empty=True)
target = Path(__file__).resolve().parents[2] / "public/lake/moon-gate.glb"
random = Random(751)
points, faces, colors, smooth = [], [], [], []
plaster, mortar, stone, edge = 0xF1EDDB, 0x464742, 0x858783, 0xA5A49A
tile, trim, dark, lattice = 0x393F41, 0x606661, 0x242A2B, 0x767972
yc, radius, outer = 1.37, 1.60, 1.815
center_width = 2.47
segments = 112


def vertex(p, color, shade=1):
    # Model in viewer coordinates (Y up, Z towards the lake).
    x, y, z = p
    points.append((x, -z, y))
    wet = max(0, 1-y*1.7+.08*sin(10*x))
    roof = 4 if abs(x) < center_width else 2.71
    shade *= (1-.24*wet) * (1-.22*exp(-abs(roof-y)*4.0))
    if color == plaster:
        shade *= 1-.11*exp(-abs(y-.48)*9)-.095*exp(-abs(abs(x)-center_width)*4)
    rgb = [min(1, shade*((color >> n) & 255)/255) for n in (16, 8, 0)]
    rgb[2] *= 1-.08*wet
    colors.append((*rgb, 1))
    return len(points)-1


def face(indices, rounded=False):
    if rounded:
        smooth.append(len(faces))
    faces.append(tuple(indices))


def quad(a,b,c,d,color,shade=1):
    face([vertex(p,color,shade) for p in (a,b,c,d)])


def join(a,b,rounded=False):
    for k in range(len(a)):
        face((a[k-1],a[k],b[k],b[k-1]),rounded)


def panel(poly,lo,hi,color,shade=1):
    """Extrude a counterclockwise elevation, including its surrounding reveals."""
    area = sum(poly[k-1][0]*p[1]-poly[k-1][1]*p[0] for k,p in enumerate(poly))
    if area < 0:
        poly = list(reversed(poly))
    back = [vertex((*p,lo),color,shade) for p in poly]
    front = [vertex((*p,hi),color,shade) for p in poly]
    face(reversed(back))
    face(front)
    join(back,front)


def slab(x,y,w,h,d,color,z=0,shade=1):
    panel([(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],
          z-d/2,z+d/2,color,shade)


def tube(path,r,color,n=6):
    """Curved ceramic rolls, ridge trim and drip tiles."""
    path = list(map(Vector,path))
    axis = (path[1]-path[0]).orthogonal().normalized()
    prev = None
    for i,p in enumerate(path):
        tangent = (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        axis = (axis-axis.dot(tangent)*tangent).normalized()
        b = tangent.cross(axis)
        ring = [vertex(p+r*(cos(tau*j/n)*axis+sin(tau*j/n)*b),color) for j in range(n)]
        if prev:
            join(prev,ring,True)
        else:
            face(reversed(ring))
        prev = ring
    face(prev)


def aperture(r,t):
    # Each circular band is terminated at ground level, not below the footpath.
    a = asin(yc/r)
    angle = -a+(pi+2*a)*t
    return (r*cos(angle),max(0,yc+r*sin(angle)))


def arch():
    # Horizontal courses of plaster from the outside of the stone ring to the jambs.
    for sign in (-1,1):
        for j in range(segments//2):
            x0,y0 = aperture(outer,j/segments)
            x1,y1 = aperture(outer,(j+1)/segments)
            for side in (-1,1):
                z = side*.245
                pts = [(sign*x0,y0,z),(sign*center_width,y0,z),
                       (sign*center_width,y1,z),(sign*x1,y1,z)]
                quad(*(pts if side == sign else pts[::-1]),plaster)
    top = yc+outer
    slab(0,(4+top)/2,center_width*2,4-top,.49,plaster)
    for sign in (-1,1):
        slab(sign*(center_width-.022),top/2,.044,top,.49,plaster)
    # Sloped reveals, a raised moulding and a separate band of dark voussoirs.
    profile = [(radius,0,mortar,.74),(radius,.24,stone,.9),
               (radius+.015,.27,edge,1),(radius+.038,.275,edge,.97),
               (radius+.053,.26,trim,.85),(outer-.054,.26,stone,1),
               (outer-.044,.276,edge,.97),(outer-.014,.276,edge,1),
               (outer,.25,trim,.84),(outer,.238,mortar,.74)]
    for side in (-1,1):
        prev = None
        for j in range(segments+1):
            row = [vertex((*aperture(r,j/segments),z*side),color,shade)
                   for r,z,color,shade in profile]
            if prev:
                for k in range(1,len(row)):
                    order = [prev[k-1],prev[k],row[k],row[k-1]]
                    face(order if side>0 else order[::-1])
            prev = row
        for j in range(56):
            a,b = (j+.022)/56,(j+.978)/56
            p = [aperture(radius+.056,a),aperture(outer-.056,a),
                 aperture(outer-.056,b),aperture(radius+.056,b)]
            panel(p,*sorted([side*.255,side*.268]),trim,random.uniform(.8,1.18))
    slab(0,.0275,1.96,.055,.70,edge)
    # Blank tablet on both faces for the runtime calligraphy.
    for side in (-1,1):
        for width,height,depth,color in [(1.97,.575,.271,trim),(1.855,.525,.305,edge),
                                          (1.78,.483,.321,mortar),(1.70,.423,.333,plaster)]:
            slab(0,3.52,width,height,.014 if depth>.305 else .069,color,side*depth)


def screen(x):
    """Four-lobed flowers linked by little square eyes. The gaps are open to the garden."""
    pitch = .432
    for i in range(5):
        for j in range(3):
            cx,cy = x+(i-2)*pitch,1.51+(j-1)*pitch
            # A softly scalloped ring with chamfered edges, connected at the cardinal points.
            prev = None
            for k in range(33):
                a = tau*k/32
                r = .160+.056*cos(4*a)
                row = [vertex((cx+(r+dr)*cos(a),cy+(r+dr)*sin(a),z),lattice,shade)
                       for dr,z,shade in [(-.016,-.05,.87),(.016,-.05,1.2),
                                          (.016,.05,.87),(-.016,.05,1.2)]]
                if prev:
                    join(row,prev)
                prev = row
            if i<4 and j<2:
                a,b = cx+pitch/2,cy+pitch/2
                for s in (-1,1):
                    slab(a+s*.068,b,.024,.27,.082,lattice)
                    slab(a,b+s*.068,.27,.024,.082,lattice)
                    for t in (-1,1):
                        # Anchor each corner of the square eye into a flower.
                        panel([(a+s*(r+w),b+t*(r-w)) for r,w in
                               [(.067,.008),(.067,-.008),(.146,-.008),(.146,.008)]],
                              -.039,.039,lattice)
    for side in (-1,1):
        for size,d,z,color in [(.142,.375,0,trim),(.067,.068,.201,edge),(.037,.04,.238,stone)]:
            if z == 0 and side < 0:
                continue
            for s in (-1,1):
                slab(x+s*1.138,1.51,size,1.32,d,color,z*side)
                slab(x,1.51+s*.705,2.42,size,d,color,z*side)
    slab(x,.732,2.56,.087,.505,edge)


def wing(sign):
    x = sign*4.775
    w = 2*(7-abs(x))
    slab(x,.417,w,.834,.346,plaster)
    slab(x,2.43,w,.56,.346,plaster)
    for side in (-1,1):
        slab(x+side*1.661,1.492,1.128,1.316,.346,plaster)
    screen(x)
    slab(sign*6.895,1.36,.21,2.72,.43,plaster)
    slab(sign*6.895,2.63,.31,.11,.53,trim)
    slab(sign*2.51,1.96,.204,3.92,.55,plaster)
    # Running bond, clipped to the spring of the stone ring.
    for course in range(4):
        bottom = course*.106
        top = bottom+.101
        for end,d in [(2.63,.56),(7,.423)]:
            x0 = sqrt(outer**2-(yc-bottom)**2) if end<3 else 2.632
            x1 = sqrt(outer**2-(yc-top)**2) if end<3 else 2.632
            left,right = x0,x1
            while max(left,right)<end-.005:
                cut = min(end,max(left,right)+random.uniform(.27,.44))
                p = [(sign*left,bottom),(sign*cut,bottom),(sign*cut,top),(sign*right,top)]
                panel(p,-d/2,d/2,stone,random.uniform(.65,1.02))
                left = right = cut+.006
    slab(sign*2.104,.449,1.066,.062,.61,edge)
    slab(sign*4.816,.449,4.368,.062,.465,edge)


def cap(center,width,z,overhang,rise,curl):
    """Roof of concave tile beds with rolled cover tiles and round end discs."""
    n = round(width/.166)
    def p(x,t,side):
        kick = curl * abs(x)**5
        h = z + kick*(1-.55*t) + rise*(.42*t+.58*t*t)
        return (center+x*width*.5,h,side*(1-t)*overhang)
    slab(center,z-.035,width-.28,.15,overhang*1.15,trim)
    for side in (-1,1):
        for j in range(n):
            a,b = j*2/n-1,(j+1)*2/n-1
            shade = random.uniform(.86,1.12)
            for k in range(4):
                pts = [p(a,k/4,side),p(b,k/4,side),p(b,(k+1)/4,side),p(a,(k+1)/4,side)]
                quad(*(pts if side>0 else pts[::-1]),tile,shade)
            u,v = p(a,0,side),p(b,0,side)
            quad(u,v,(v[0],v[1]-.068,v[2]),(u[0],u[1]-.068,u[2]),dark)
            # Smooth plastered support climbs under the upturned edge of the roof.
            quad((u[0],u[1]-.063,u[2]),(v[0],v[1]-.063,v[2]),
                 (v[0],z-.11,side*.20),(u[0],z-.11,side*.20),mortar)
        for j in range(n+1):
            s = j*2/n-1
            tube([p(s,k/4,side) for k in range(5)],.049,trim,8)
            x,y,d = p(s,0,side)
            tube([(x,y,d),(x,y,d+.039*side)],.056,tile,10)
            tube([(x,y,d+.038*side),(x,y,d+.046*side)],.034,trim,8)
    ridge = [(center+s*width*.5,z+rise+.043+curl*.45*abs(s)**5,0)
             for s in (j/14 for j in range(-14,15))]
    tube(ridge,.091,trim,10)
    for sign in [-1,1]:
        x = center+sign*width*.5
        h = z+rise+.043+curl*.45
        tube([(x-sign*.16,h-.02,0),(x,h+.018,0),(x+sign*.051,h+.155,0)],.059,tile,8)


arch()
for s in (-1,1):
    wing(s)
    cap(s*4.80,4.58,2.74,.40,.23,.128)
cap(0,5.69,4.04,.59,.39,.325)

mesh = bpy.data.meshes.new("Pierced plaster, stone and clay")
mesh.from_pydata(points,[],faces)
mesh.update()
for i in smooth:
    mesh.polygons[i].use_smooth = True
attr = mesh.color_attributes.new(name="Color",type="BYTE_COLOR",domain="POINT")
for slot, rgba in zip(attr.data,colors):
    slot.color_srgb = rgba

# A small embedded seamless grain modulates the vertex-shaded masonry.
noise = np.random.default_rng(419)
size = 512
texture = np.full((size,size),.885)
for cell, weight in [(8,.021),(32,.024),(128,.021),(512,.047)]:
    values = noise.normal(0,weight,(cell,cell))
    p = np.arange(size)*cell/size
    left = p.astype(int)
    right = (left+1)%cell
    frac = p-left
    rows = values[:,left]*(1-frac)+values[:,right]*frac
    texture += rows[left,:]*(1-frac[:,None])+rows[right,:]*frac[:,None]
pixels = np.ones((size,size,4),dtype=np.float32)
pixels[:,:,:3] = np.clip(texture[:,:,None],.4,1)
image = bpy.data.images.new("Mineral grain",width=size,height=size,alpha=False)
image.pixels.foreach_set(pixels.ravel())
image.pack()
uv = mesh.uv_layers.new()
for loop in mesh.loops:
    x,y,z = points[loop.vertex_index]
    uv.data[loop.index].uv = ((x+.67*y)/1.78,(z+.39*y)/1.78)
material = bpy.data.materials.new("Weathered limestone and slate")
nodes = material.node_tree.nodes
paint = nodes.new("ShaderNodeTexImage")
paint.image = image
shader = nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .85
material.node_tree.links.new(paint.outputs["Color"],shader.inputs["Base Color"])
mesh.materials.append(material)
gate = bpy.data.objects.new("Autumn Moon garden gate",mesh)
bpy.context.collection.objects.link(gate)
bpy.context.view_layer.update()
mesh.calc_loop_triangles()
print("Dimensions",tuple(gate.dimensions),"Triangles",len(mesh.loop_triangles))
target.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",export_yup=True,
                          export_vertex_color="ACTIVE",export_animations=False)
print("GLB bytes",target.stat().st_size)
