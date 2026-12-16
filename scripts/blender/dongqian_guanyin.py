"""A study of the white figure in the shallows of Xiaoputuo.
Run Blender with -b --factory-startup --python-exit-code 1 --python scripts/blender/dongqian_guanyin.py
Overall height and water jar: https://gs.ctrip.com/html5/you/travels/479/3980952.html
Posture: https://www.fanshouji.com/da-ka-dong-qian-hu/
Outline and ao (mythical fish) pedestal: https://you.ctrip.com/sight/ningbo83/25870.html
These are original, approximate sculpted forms. Coordinates below use metres,
Y up and +Z towards the viewer, transformed to Blender axes on export.
"""
from math import sin, cos, pi, tau, exp, sqrt
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
output = Path(__file__).resolve().parents[2] / "public/dongqian/xiayu-guanyin.glb"
points, faces, shades = [], [], []


def vertex(p, tone):
    x, y, z = p
    points.append((x, -z, y))
    shades.append(tone)
    return len(points)-1


def connect(a, b, wrap=True):
    for j in range(0 if wrap else 1, len(a)):
        faces.append((a[j-1], a[j], b[j], b[j-1]))


def loft(rows, sides=32, detail=None, tone=1, arc=pi):
    """Rows from bottom to top are height, centre, and two section radii."""
    last = None
    for i, (y, x, z, w, d) in enumerate(rows):
        ring = []
        for j in range(sides if arc == pi else sides + 1):
            a = arc * (2*j/sides-1)
            rx, rz = sin(a), cos(a)
            p = Vector((x + w*rx, y, z + d*rz))
            if detail:
                detail(p, a, i)
            ring.append(vertex(p, tone))
        if last:
            connect(last, ring, arc == pi)
        elif arc == pi:
            faces.append(tuple(reversed(ring)))
        last = ring
    if arc == pi:
        faces.append(tuple(last))


def oval(x, y, z, w, h, d, tone=1, sides=12, rows=8):
    angles = [pi * (i/rows - .5) * .96 for i in range(rows + 1)]
    loft([(y+h*sin(a), x, z, w*cos(a), d*cos(a)) for a in angles], sides, tone=tone)


def spline(path, samples):
    path = list(map(Vector, path))
    for i, (b, c) in enumerate(zip(path, path[1:])):
        m = (c-path[max(0, i-1)])*.5
        n = (path[min(i+2, len(path)-1)]-b)*.5
        for j in range(samples):
            t = j/samples
            yield b.lerp(c, t*t*(3-2*t)) + (m*(1-t) - n*t)*(t*(1-t))
    yield path[-1]


def cord(path, radius=None, sides=7, samples=4, tone=1):
    """Sweep a varying radius around a smooth centreline, in a transported frame."""
    if radius is not None:
        path = [(*p, radius) for p in path]
    curve = list(spline(path, samples))
    last = None
    for i, center in enumerate(curve):
        axis = (curve[min(len(curve)-1, i+1)] - curve[max(i-1, 0)]).to_3d().normalized()
        if last:
            u = (u - axis*axis.dot(u)).normalized()
        else:
            u = axis.orthogonal().normalized()
        v = axis.cross(u)
        ring = []
        for j in range(sides):
            a = tau*j/sides
            p = center.to_3d() + (u*cos(a)+v*sin(a))*max(.001, center.w)
            ring.append(vertex(p, tone))
        if last:
            connect(last, ring)
        else:
            faces.append(tuple(reversed(ring)))
        last = ring
    faces.append(tuple(last))


def face():
    # A rounded chin, full cheeks, receding temples. Sculpt the continuous
    # surface before tilting the head so the lowered gaze lands at the shore.
    section = [(0,.085,.085,.184),(.042,.214,.228,.116),(.143,.351,.38,.034),
               (.31,.436,.452,0),(.50,.489,.495,0),(.72,.486,.488,-.018),
               (.91,.458,.475,-.044),(1.05,.385,.40,-.062),
               (1.14,.273,.321,-.066),(1.21,.094,.106,-.06)]
    profile = list(spline(section, 7))

    def spot(x, h, width, height):
        return exp(-(x/width)**2 - (h/height)**2)

    def relief(x, h):
        x = abs(x)
        eye = .504 + .038*((x-.196)/.14)**2 + (x-.2)*.065
        brow = .658 - 1.78*(x-.205)**2
        # Bridge, nostrils and philtrum.
        z = .069*spot(x,h-.466,.077,.163) + .064*spot(x,h-.36,.071,.063)
        z += .059*spot(x-.069,h-.344,.048,.037) - .038*spot(x-.052,h-.314,.023,.019)
        z -= .008*spot(x,h-.282,.024,.041)
        # High cheek, folded lids and the small ridge above the eye socket.
        z += .029*spot(x-.245,h-.375,.148,.117) - .034*spot(x-.2,h-.539,.139,.09)
        z += .035*spot(x-.206,h-brow,.156,.054)
        z += .033*spot(x-.2,h-eye-.029,.095,.044) - .012*spot(x-.2,h-eye,.111,.015)
        # A very slight smile.
        lip = .195 + .032*(x/.15)**2
        z += .042*spot(x,h-.193,.15,.083)
        z += .029*spot(x-.035,h-lip-.019,.075,.02) + .029*spot(x,h-lip+.021,.086,.028)
        z += .027*spot(x,h-.061,.139,.043)
        return z

    def pose(x, h, z):
        return (.016+x, 8.095 + .985*h - .17*z, .13 + .17*h + .985*z)

    def surface(x, h):
        for a,b in zip(profile, profile[1:]):
            if a.x <= h <= b.x:
                _, w, d, off = a.lerp(b,(h-a.x)/(b.x-a.x))
                return off + d * sqrt(max(0, 1-(x/w)**2)) + relief(x,h)
        raise ValueError(h)

    last = None
    for h, w, d, off in profile:
        ring = []
        for i in range(96):
            # Concentrate vertices towards the face, fewer at the back.
            a = (i/96-.5)*tau
            a -= .55*sin(a)
            x, z = w*sin(a), off + d*cos(a)
            if cos(a) > 0:
                z += relief(x, h)
            ring.append(vertex(pose(x,h,z), 1))
        if last:
            connect(last, ring)
        else:
            faces.append(tuple(reversed(ring)))
        last = ring
    faces.append(tuple(last))
    for s in (-1, 1):
        for feature in ('brow', 'lid', 'mouth'):
            line = []
            for j in range(15):
                t = j/14
                if feature == 'brow':
                    x, radius = .068+.301*t, .011*sin(pi*t)**.62
                    h = .646 - 1.85*(x-.208)**2
                elif feature == 'lid':
                    x, radius = .072+.254*t, .009*sin(pi*t)**.48
                    h = .504 + .038*((x-.196)/.14)**2 + (x-.2)*.065
                else:
                    x, radius = .14*t, .007*(1-t*t)
                    h = .195 + .032*(x/.15)**2
                line.append((*pose(s*x, h, surface(x,h)+.003), radius))
            cord(line, samples=1, tone=.31 if feature == 'lid' else .54)
        # Lobes and open ring ornaments.
        oval(.016+s*.461, 8.50,.14, .111,.224,.075,.92)
        cord([(.016+s*(.483+.067*cos(tau*j/16)), 8.23+.126*sin(tau*j/16), .232)
              for j in range(17)], .024, samples=1)
        oval(.016+s*.483,8.345,.24,.054,.052,.046)
    oval(*pose(0,.728,surface(0,.728)), .027,.032,.021,.79)
    # Hairline and raised crown with a fan of reliefs.
    oval(0,9.11,.111,.535,.396,.552,.72,24)
    oval(0,9.49,.053,.355,.406,.478,.78,20)
    for i in range(-5,6):
        a = i*.232
        x,z = sin(a),cos(a)
        h = 9.5-.233*abs(x)
        cord([(.462*x,8.932+.059*abs(x),.239+.411*z,.059),
              (.488*x,9.253-.172*abs(x),.252+.406*z,.095),
              (.469*x,h,.248+.358*z,.021)],sides=8,samples=3)
        oval(.472*x,9.138-.08*abs(x),.283+.411*z,.052,.062,.036,.85,8,5)
    for i in range(2):
        cord([(.488*sin(a),8.942+.062*i+.056*abs(sin(a)),.252+.433*cos(a))
              for a in [j*.106 for j in range(-12,13)]],.026,samples=1)
    oval(0,9.233,.717,.079,.138,.042)


def veil():
    # Open over the face, resting on the shoulders and sweeping back in a train.
    folds = [(4.73,.769,.651,.266,-.124),(5.99,1.15,.874,.14,-.12),
             (6.84,1.28,.822,-.018,.03),(7.345,1.16,.728,-.124,.136),
             (7.74,.832,.622,-.291,.235),(8.12,.713,.613,-.38,.255),
             (8.5,.646,.634,-.443,.213),(8.966,.621,.688,-.554,.159),
             (9.36,.583,.668,-.59,.10),(9.62,.487,.532,-.664,.029),
             (9.79,.398,.53,-.745,.098),(9.86,.366,.465,-.907,.094),
             (9.926,.313,.334,-1.,.093),(9.963,.121,.109,-1.,.099)]
    last = None
    rims = [[],[]]
    # Interpolate angular extent independently to keep the opening smooth.
    rows = list(spline([(h,w,d,e) for h,w,d,e,_ in folds], 3))
    for j,(h,w,d,e) in enumerate(rows):
        ring = []
        i = min(j//3,len(folds)-2)
        z = folds[i][-1]+(folds[i+1][-1]-folds[i][-1])*(j/3-i)
        for k in range(39):
            u = (k-19)/19
            a = pi + u * (1-e)*pi/2
            wave = (.044*cos(14*a+.75*h) + .023*cos(7*a-2*h))*min(1,w)*min(1,10-h)
            x = (w+wave)*sin(a)
            p = x, h+.031*sin(a*5)*min(1,10-h)+.98*u*u*max(0,(6-h)/1.3), z+(d+wave)*cos(a)
            ring.append(vertex(p,1))
            if k==0 or k==38:
                rims[int(k>0)].append(p)
        if last:
            connect(last,ring,False)
        last = ring
    for rim in rims:
        cord(rim,.041,samples=1)
    cord([(-.42,9.704,.394,.031),(-.354,9.82,.592,.063),(0,9.76,.657,.069),
          (.354,9.82,.592,.063),(.42,9.704,.394,.031)],sides=10)
    oval(0,9.841,.319,.397,.148,.337,sides=24)
    oval(0,9.63,.329,.388,.277,.271,.946,sides=20)


def robes():
    # Neck and chest beneath the crossing folds of the mantle.
    loft([(6.63,0,0,.71,.56),(7.26,0,0,.84,.54),(7.47,0,.013,.766,.459),
          (7.63,0,.033,.5,.36),(7.78,0,.05,.349,.308),
          (8.09,.016,.109,.32,.298),(8.406,.02,.129,.376,.343)])
    # Shift weight to one leg, gather the inner garment at the sash.
    body = [(1.43,.019,.042,1.045,.822),(1.666,.04,-.017,1.11,.847),
            (1.958,.055,-.079,1.035,.844),(2.609,.129,-.008,.963,.788),
            (3.481,.209,.035,.955,.747),(4.55,.166,0,.85,.689),
            (5.34,.12,.034,.78,.63),(5.88,.064,0,.719,.586),
            (6.518,.018,.034,.691,.576),(6.875,0,.01,.775,.587),(7.165,0,0,.785,.527)]
    def robe(p,a,i):
        t = (p.y-1.4)/5.78
        f = 15*a+.93*sin(4*a+4*t)+.57*sin(3*t)
        r = (.04*cos(9*a+t*4)+.05*cos(f)+.026*sin(f*2))*(1-.57*t)
        p.x += r*sin(a)
        p.z += r*cos(a)
        p.y += (1-t)**3 * (.112*cos(a*3)+.13*cos(a))
    # A pleated under-robe is visible below the shorter, windswept stole.
    skirt = len(points)
    loft(body,104,robe,.962)
    for s in (-1,1):
        oval(.31*s,1.519,.522,.223,.121,.501,.956,16)
        for k in range(5):
            oval(s*(.17+.072*k),1.491,1-.017*k*k,.067-.005*k,.062,.113,sides=8,rows=5)
    for i in range(skirt,len(points)):
        x,z,h=points[i]
        points[i]=(.879*x,.886*z,1.724+(h-1.43)*.949)
    shell = len(points)
    # Cloak is an open shell with deep, broad flutes and a rolled border.
    mantle = [(1.419,.06,-.068,1.352,.988,.625),(1.704,.018,-.071,1.368,1.018,.637),
              (2.22,.066,-.099,1.309,1.037,.557),(3.01,.14,-.116,1.255,.997,.43),
              (3.877,.129,-.144,1.14,.896,.313),(4.82,.124,-.146,1.021,.823,.24),
              (5.62,.021,-.081,.958,.791,.41),(6.08,.052,-.036,.903,.721,.594),
              (6.72,0,0,1.008,.732,.645),(7.39,0,0,1.096,.56,.72),
              (7.61,0,0,.719,.482,.661),(7.706,0,0,.548,.389,.626),(7.7,0,0,.39,.257,.705)]
    rims = [[],[]]
    last = None
    for i,(y,x,z,w,d,split) in enumerate(mantle):
        ring=[]
        for k in range(85):
            u = k/42-1
            a = pi+(pi-split)*u
            waist = (y-1.4)/6.306
            r = (.072*cos(12*a+.47*y)+.041*cos(19*a-.63*y)+.039*cos(8*a+.44*y))*(1-.64*waist)
            r += .056*abs(u)**11
            h = y + (.096*sin(4*a)+.072*cos(6*a))*(1-waist)**2
            p = x+(w+r)*sin(a),h,z+(d+r)*cos(a)
            ring.append(vertex(p,1))
            if k==0 or k==84:
                rims[int(k>0)].append(p)
        if last:
            connect(last,ring,False)
        last = ring
    for path in rims:
        cord(path,.071,9)
    for i in range(shell,len(points)):
        x,z,h=points[i]
        t=min(1,max(0,(h-1.4)/6.3))
        scale=.719+.271*t
        points[i]=(scale*x,z,2.69+(h-1.4)*.795+.224*cos(6*x+z)*(1-t)**4)
    # Shorter layer covering the knees. Lift the corner away from the
    # supporting leg, back towards the lake in a wind-driven curl.
    def border(q,a,i):
        wave = sin(a*6+.69*i)+.52*cos(a*13-.36*i)
        q.x += .078*sin(a)*wave
        q.z += .082*cos(a)*wave
        q.y += .261*(sin(3*a)+.54*cos(6*a)+.181*cos(12*a))*(1-i/6)**2
    loft([(3.349,.024,-.06,1.121,1.178),(3.415,.02,-.06,1.143,1.212),
          (3.52,.019,-.074,1.05,1.099),(3.883,.059,-.068,1.044,1.05),
          (4.399,.054,-.063,1.066,1.005),(5.03,.038,0,.952,.904),
          (5.675,.056,0,.855,.721)],86,border)
    cord([(.695,4.145,.611,.124),(.884,3.733,.334,.208),(1.214,3.402,.102,.202),
          (1.426,3.543,-.195,.176),(1.455,3.916,-.414,.121),(1.347,4.12,-.523,.049)],sides=13)
    def fold(p,a,i):
        advance = .06*sin(9*a+i*.42)
        p.x += advance*sin(a)
        p.z += advance*cos(a)
        p.y += (.104*cos(7*a)+.089*cos(4*a))*(1-i/4)
    loft([(2.619,.087,0,1.076,.941),(2.676,.088,0,1.115,.956),
          (2.767,.1,0,1.048,.919),(3.191,.07,0,1.029,.928),
          (3.784,.018,0,.987,.901)],68,fold)
    # Swags gather across the opposite hip from the raised wrist.
    for i in range(4):
        h = 6.049-.192*i
        cord([(-1.163,h+.412,.569,.037),(-.917,h-.089,.827,.053),
              (-.646,h-.18,.893,.053),(-.244,h+.011,.802,.061),
              (.082,h+.364,.898,.031)])
    cord([(-.178,6.13,.713,.087),(-.375,5.322,.877,.087),(-.371,4.408,.913,.086),
          (-.254,4.079,1.059,.058),(.328,3.849,.965,.017)])
    cord([(-.947,4.694,.432,.061),(-.769,4.099,.721,.067),(-.389,4.032,1.025,.063),
          (-.216,4.297,1.056,.061),(-.314,4.541,.966,.014)])
    for j in range(3):
        x=.191+.243*j
        cord([(x,5.762,.694,.012),(x-.062,5.341,.802,.044),
              (x-.141,4.508,.963-.153*j,.052),(x+.163,3.879,.926-.136*j,.031)])
    for s in (-1,1):
        # Beaded collar and the layered lapels.
        cord([(s*.265,7.68,.078,.07),(s*.621,7.449,.484,.107),
              (s*.606,6.917,.579,.101),(s*.31,6.309,.686,.116),(-s*.15,5.957,.688,.068)])
        cord([(s*.219,7.67,.069,.055),(s*.468,7.413,.419,.065),
              (s*.435,6.917,.563,.045),(s*.211,6.512,.606,.03)])
        for j in range(10):
            f = j/9
            oval(s*(.431-.398*f*f),7.416-.444*f,.417+.169*f,.043,.043,.043,sides=8,rows=5)
    cord([(-.42,7.474,.413,.031),(-.281,7.338,.512,.026),(0,7.264,.573,.026),
          (.286,7.338,.512,.026),(.425,7.474,.413,.031)])
    oval(0,6.846,.615,.095,.16,.069,.874)
    oval(0,6.716,.63,.053,.086,.043)


def sleeve(s, profile):
    def flute(p,a,i):
        r = (.051*sin(a*8 + p.y*1.2)+.026*cos(a*6-p.y))*min(1, i*.65, (len(profile)-i)*.48)
        p.x += sin(a)*r
        p.z += cos(a)*r
        p.y += .038*cos(3*a)
    loft([(y,x*s,z,w,d) for y,x,z,w,d in profile], 48, flute)
    # Deeply curved sleeve hems, tracing the fall of cloth from the wrist.
    for j in range(3):
        seam = []
        f=j/3
        for i, (y,x,z,w,d) in enumerate(profile[:-2]):
            a = .11-2.18*f+.54*sin(.62*i)
            seam.append((s*(x+w*sin(a)),y,z+d*cos(a),.024 if i==0 else .059-.009*j))
        cord(seam,samples=3)


def arms():
    sleeve(-1,[(3.735,.711,.226,.061,.095),(4.01,.733,.262,.21,.227),
               (4.733,.786,.288,.381,.438),(5.227,.851,.322,.409,.587),
               (5.677,.961,.357,.425,.693),(5.923,1.023,.391,.409,.687),
               (6.138,1.023,.241,.392,.643),(6.554,.988,.093,.316,.503),
               (7.214,.836,.069,.288,.449),(7.453,.745,.087,.217,.319),
               (7.548,.707,.013,.132,.191)])
    sleeve(1,[(3.358,1.145,-.006,.061,.123),(3.61,1.016,.091,.236,.293),
              (4.11,.761,.266,.475,.526),(4.61,.741,.329,.47,.545),
              (5.257,.653,.398,.537,.636),(5.835,.574,.463,.626,.803),
              (6.136,.583,.431,.645,.811),(6.439,.636,.346,.56,.653),
              (6.941,.797,.154,.377,.527),(7.386,.788,.011,.346,.412),
              (7.517,.774,.0,.199,.23)])
    for i in range(4):
        h = 6.395-.241*i
        cord([(1.061,h+.1,.351,.036),(.891,h-.084,.783,.044),
              (.553,h+.022,1.136,.038),(.204,h+.125,1.236,.016)])
    cord([(.788,5.715,.623,.244),(.588,5.98,.837,.374),
          (.296,6.136,.967,.313),(.274,6.246,1.033,.281)],sides=24)
    hand = len(points)
    # Bracelet and forearm visible above the gathered sleeve.
    cord([(.911,6.345,.768,.232),(.818,6.633,.878,.184),(.752,6.955,.914,.136),
          (.707,7.112,.941,.146)],sides=16)
    for j in range(12):
        a = tau*j/12
        oval(.784+.147*sin(a),6.85+.031*sin(a),.91+.147*cos(a),.046,.046,.046,sides=7,rows=5)
    # Thumb and middle finger touch. The index and two outer fingers unfurl.
    loft([(6.954,.746,.929,.123,.126),(7.061,.701,.936,.167,.139),
          (7.178,.677,.934,.206,.123),(7.292,.66,.91,.177,.094),
          (7.324,.645,.894,.142,.074)], 16)
    fingers = [
        [(.536,7.076,1,.083),(.444,7.182,1.075,.071),(.435,7.314,1.102,.058),
         (.48,7.374,1.108,.046),(.524,7.402,1.102,.02)],
        [(.553,7.241,.879,.06),(.471,7.457,.875,.048),(.363,7.587,.887,.039),
         (.288,7.621,.895,.017)],
        [(.624,7.269,.937,.057),(.584,7.421,.965,.051),(.546,7.438,1.051,.041),
         (.507,7.384,1.102,.024)],
        [(.727,7.253,.939,.053),(.733,7.456,.976,.048),(.663,7.6,.97,.037),
         (.596,7.648,.946,.021)],
        [(.807,7.221,.935,.045),(.849,7.407,.915,.038),(.829,7.53,.895,.03),
         (.778,7.603,.873,.017)]]
    for path in fingers:
        cord(path, sides=8)
    for i in range(hand,len(points)):
        x,z,h=points[i]
        points[i]=(x-.571,z-.191,6.343+(h-6.765)*.876)
    # Drapery leaves only the wrist exposed beyond the rolled cuff.
    cord([(.508,6.026,.872,.185),(.329,6.124,.945,.192),(.246,6.303,1.064,.15)])
    # Other arm reaching forward out of the draped sleeve.
    wrist = len(points)
    cord([(-1.221,5.688,.603,.212),(-1.383,5.438,.791,.212),
          (-1.612,5.244,1.038,.158),(-1.644,5.101,1.175,.197)],sides=16)
    oval(-1.679,5.027,1.222,.219,.19,.144)
    cord([(-1.461,5.16,1.191,.067),(-1.45,5.058,1.301,.071),
          (-1.476,4.976,1.399,.051),(-1.526,4.948,1.413,.029)])
    for j in range(4):
        x,y=-1.821+.07*j,4.969-.062*j
        cord([(x-.018,y+.134,1.203,.054),(x-.079,y+.044,1.319,.049),
              (x-.05,y-.015,1.423,.046),(x+.036,y-.054,1.469,.034),
              (x+.082,y-.056,1.456,.016)], sides=8)
    for i in range(wrist,len(points)):
        x,z,h=points[i]
        points[i]=(x+.081,z-.03,5.699+(h-5.01)*.646)
    cord([(-1.025,6.136,.702,.253),(-1.213,5.876,.901,.244),(-1.472,5.737,1.135,.156)])
    # Rim, flared mouth, shoulder, belly and stepped foot of the inverted vase.
    flask=[(-.603,.049),(-.642,.076),(-.632,.117),(-.58,.137),(-.564,.116),
           (-.504,.083),(-.304,.074),(-.03,.112),(.105,.196),(.236,.264),
           (.37,.273),(.528,.223),(.604,.158),(.643,.136),(.671,.149),(.69,.177),(.735,.177)]
    last=None
    for h,r in flask:
        ring=[]
        for k in range(24):
            a = tau*k/24
            x = r*sin(a)
            ring.append(vertex((-1.584+.476*x+.642*h,5.599+.476*h-.642*x,1.356+.799*r*cos(a)),.936))
        if last:
            connect(last, ring)
        last=ring
    faces.append(tuple(last))


def pedestal():
    # The pedestal seen from the embankment is a sideways dragon-fish.
    # The two jaws are separate, so daylight passes through the mouth.
    loft([(-.355,0,0,2.208,1.418),(.164,0,0,2.208,1.418),
          (.195,0,0,2.25,1.45),(.233,0,0,2.25,1.45)],8,tone=.255)
    loft([(.207,.357,0,1.77,1.291),(.339,.341,0,1.739,1.283),
          (.853,.256,0,1.683,1.263),(1.116,.152,0,1.561,1.164),
          (1.257,.127,0,1.286,1.086)],36,tone=.943)
    for sign in (-1,1):
        for i in range(5):
            a=i*.19
            cord([(.74+a,.996-.29*i*.061,sign*(1.103-a*.32),.106),
                  (1+a,.613,sign*(1.113-a*.28),.119),
                  (1.179+a,.233,sign*(1.084-a*.575),.046)],samples=3,tone=.892)
        # Sculpt the brow and lidded eye in relief on each cheek.
        oval(.175,.624,sign*1.189,.477,.307,.227,sides=20)
        cord([(-.289,.539,sign*1.289,.025),(-.171,.777,sign*1.344,.065),
              (.143,.912,sign*1.339,.089),(.474,.799,sign*1.318,.074),(.717,.537,sign*1.25,.042)])
        cord([(-.239,.571,sign*1.279,.039),(.084,.541,sign*1.418,.052),
              (.316,.573,sign*1.426,.046),(.571,.729,sign*1.29,.012)],tone=.581)
        cord([(.201,1.022,sign*1.059,.141),(.975,1.091,sign*1.004,.204),
              (1.603,1.288,sign*.799,.176),(1.959,1.433,sign*.556,.064)],sides=12)
        cord([(.736,1.064,sign*.928,.153),(1.22,1.422,sign*.877,.144),
              (1.619,1.608,sign*.747,.063)],sides=12)
        for i in range(3):
            h=.383+.235*i
            cord([(1.584,h,sign*.633,.118),(2.061-.155*i,h+.082,sign*.451,.117),
                  (2.201-.216*i,h+.269,sign*.418,.038)],sides=9)
    cord([(-.62,.476,0,.36),(-1.186,.39,0,.247),(-1.826,.366,0,.159),(-2.301,.527,0,.061)],sides=18)
    for j in range(-2,3):
        z=j*.258
        cord([(-.683,.844,z,.452),(-1.328,.873,z*.94,.276),(-1.854,1.127,z*.897,.281),
              (-2.143,1.467,z*.809,.253),(-2.212,1.559,z*.753,.159)],sides=14)
    for s in (-1,1):
        cord([(-.293,.832,1.023*s,.126),(-1.021,.752,.818*s,.13),
              (-1.71,.863,.721*s,.128),(-2.143,1.212,.644*s,.133),(-2.251,1.523,.501*s,.079)])
        oval(-2.108,1.571,s*.478,.228,.168,.166,tone=.928)
        oval(-2.139,1.572,s*.616,.117,.079,.076,tone=.611)
    # Close the load-bearing core under the feet and under the lotus petals.
    loft([(1.052,.026,0,1.313,1.072),(1.364,.048,0,1.249,1.081),
          (1.587,.031,0,1.143,1.044),(1.685,-.007,0,1.038,.968),
          (1.789,0,-.011,.963,.729)],32,tone=.928)
    petal = len(points)
    # Staggered rows of lotus petals with recurved tips.
    for row in range(2):
        for k in range(15):
            a = tau*(k+row*.5)/15
            last = None
            for t,w,r,d in [(0,.079,1.18,.051),(.16,.203,1.336,.111),
                            (.465,.324,1.573,.156),(.761,.291,1.671,.124),
                            (.93,.115,1.704,.055),(1,.014,1.776,.017)]:
                y=.666+row*.251+.59*t
                ring=[]
                for j in range(12):
                    b=tau*j/12
                    u=w*sin(b)
                    v=r-.217*row+d*cos(b)+.047*sin(b)**2
                    ring.append(vertex((cos(a)*u+sin(a)*v,y,(cos(a)*v-sin(a)*u)*.906),.933))
                if last:
                    connect(last,ring)
                last=ring
            faces.append(tuple(last))

    for i in range(petal,len(points)):
        x,z,h=points[i]
        points[i]=(.806*x,.835*z,1.073+(h-.666)*.714)


def bake(mesh):
    # Integrate visibility in the upper hemisphere at each vertex once.
    # This keeps the stone legible in diffuse light without runtime SSAO.
    tree = BVHTree.FromPolygons(points, faces)
    directions=[]
    for i in range(48):
        y=1-(i+.5)/24
        r=sqrt(1-y*y)
        directions.append(Vector((r*sin(i*2.39996),r*cos(i*2.39996),y)))
    light = []
    for v in mesh.vertices:
        n = v.normal
        p = v.co+n*.004
        shade = 0
        for ray in directions:
            k=n.dot(ray)
            if k <= 0:
                continue
            distance=tree.ray_cast(p,ray,1.34)[3]
            if distance is not None:
                shade += k*max(0,1-sqrt(distance/1.34))
        light.append(max(.12,1-shade/12))
    # Bilateral smoothing across mesh edges only, keeping the carving sharp.
    sums, counts = light.copy(), [1]*len(light)
    for edge in mesh.edges:
        a,b=edge.vertices
        sums[a]+=light[b]
        sums[b]+=light[a]
        counts[a]+=1
        counts[b]+=1
    color=mesh.color_attributes.new(name="Stone", type="BYTE_COLOR", domain="POINT")
    for i,attr in enumerate(color.data):
        occlusion=.68*light[i]+.32*sums[i]/counts[i]
        film = .71+.29*min(1,max(0,points[i][2]*2.7))
        lum=shades[i]*occlusion*film
        attr.color = (lum,lum*.982,lum*.921,1)


def export():
    mesh=bpy.data.meshes.new("Shuiyue")
    mesh.from_pydata(points,[],faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth=True
    bake(mesh)
    mesh.calc_loop_triangles()
    print("Sculpture", len(mesh.vertices), "vertices,",len(mesh.loop_triangles),"triangles")
    mat=bpy.data.materials.new("Carved stone")
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=(1,1,1,1)
    shader.inputs["Roughness"].default_value=.772
    mesh.materials.append(mat)
    obj=bpy.data.objects.new("Shuiyue",mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    print("Dimensions",tuple(obj.dimensions))
    output.parent.mkdir(exist_ok=True,parents=True)
    bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",export_yup=True,
                              export_vertex_color="ACTIVE",export_animations=False)
    print("GLB bytes",output.stat().st_size)


face()
veil()
robes()
arms()
pedestal()
export()
