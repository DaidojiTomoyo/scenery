import * as T from "three";
import { Joinery, between, lift, point } from "@/models/joinery";
import { randomSource } from "@/shared/random";

const soffit = 0x848a90,
  trim = 0xc9caca,
  seam = 0x3b4149;
const course = 2.95,
  bay = 6.8;

// The roof and the curtain wall alternate by half a storey. Dimensions are
// read from KKAA's south elevation and section, the setbacks from the plans.
// https://kkaa.co.jp/img/2022/06/68cd2f276bbca9b5e71b9899c162aa92.jpg
// https://kkaa.co.jp/img/2022/06/190a96a77246ac01e50f58cdc8f8544e.jpg

// Eight rounded pans per repeat. Bake the overlap, independently toned
// pieces and ridges into mipmapped albedo and tangent-space normals rather
// than submitting the individual hand-made tiles to the renderer.
function tiles() {
  const size = 256,
    rand = randomSource(6259);
  const albedo = new Uint8Array(size * size * 4),
    normal = new Uint8Array(albedo.length);
  const clay = Array.from({ length: 8 * 16 }, () => rand() * 0.175 + 0.815);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (x % 32) - 16;
      const ridge = Math.cos((Math.PI * dx) / 16);
      const dy = (y + Math.round((1 - ridge) * 1.61)) % size;
      const seam = dy % 16;
      const k = 4 * (y * size + x);
      const piece = clay[Math.floor(x / 32) + 8 * Math.floor(dy / 16)];
      const v =
        piece * (0.784 + 0.152 * ridge + 0.081 * rand()) * (seam === 0 ? 0.44 : seam === 1 ? 0.697 : 1);
      const nx = 0.864 * Math.sin((Math.PI * dx) / 16),
        ny = seam === 0 ? -0.831 : seam === 1 ? -0.62 : 0.066;
      const r = 127 / Math.hypot(nx, ny, 1);
      albedo[k] = Math.round(v * 253);
      albedo[k + 1] = Math.round(v * 249);
      albedo[k + 2] = Math.round(v * 241);
      normal[k] = 128 + nx * r;
      normal[k + 1] = 128 + ny * r;
      normal[k + 2] = 128 + r;
      normal[k + 3] = albedo[k + 3] = 255;
    }
  const make = (data: Uint8Array) => {
    const map = new T.DataTexture(data, size, size);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  };
  return new T.MeshStandardMaterial({
    map: make(albedo),
    normalMap: make(normal),
    color: 0x747880,
    roughness: 0.784,
    side: T.DoubleSide,
  });
}

type Node = [number, number];
const X = (k: number) => 0.6 + k * bay;
const Y = (n: number) => 0.303 + course * n;

// The stagger of the lake and village fronts is important, particularly
// where the lower roof returns towards the path on the west end.
const front = [5.2, 9, 9, 12.8, 14.8, 16.9, 18.9, 20.9, 21.1];
const rear = [-22.3, -20.3, -20.3, -18.4, -18.4, -16.4, -14.4, -12.4, -10.3];
function edge(k: number, side: number) {
  const rows = side === 1 ? front : rear;
  const i = Math.max(0, Math.min(7, Math.floor(k) + 4));
  return T.MathUtils.lerp(rows[i], rows[i + 1], k + 4 - i);
}

export function museumRoof(frame: Joinery, glass: Joinery) {
  const positions: number[] = [],
    indices: number[] = [],
    uv: number[] = [];
  // Several of the roof planes meet the lawn. Clip the steel lining at
  // grade, keeping the angle and the dark reveal at the foot of each V.
  const cut = (a: T.Vector3, b: T.Vector3) => (a.y >= 0 ? a : between(a, b, a.y / (a.y - b.y)));
  function edgeBar(a: T.Vector3, b: T.Vector3, w: number, color: number) {
    if (Math.max(a.y, b.y) > 0) frame.beam(cut(a, b), cut(b, a), w, color);
  }
  function lining(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, color: number) {
    if (Math.min(a.y, b.y, c.y, d.y) >= 0) {
      frame.face(a, b, c, d, color, 0, "stone");
      return;
    }
    const points: T.Vector3[] = [];
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, d],
      [d, a],
    ]) {
      if (p.y >= 0) points.push(p);
      if (p.y * q.y < 0) points.push(cut(p.y < 0 ? p : q, p.y < 0 ? q : p));
    }
    for (let i = 2; i < points.length; i++)
      frame.face(points[0], points[i - 1], points[i], points[0], color, 0, "stone");
  }
  function panel(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, west = false) {
    const n = positions.length / 3;
    for (const v of [a, b, c, d]) {
      positions.push(v.x, v.y, v.z);
      uv.push((west ? v.x : v.z) / 1.762, -v.y / 0.915);
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  // A folded metal return wraps under each projecting course. Narrow seams
  // divide it into individual sheets, following the pitch of the ridge.
  function fascia(
    a: T.Vector3,
    b: T.Vector3,
    inward: T.Vector3,
    depth: number,
    height: number,
    screen: boolean,
  ) {
    const back = (v: T.Vector3, r: number, h: number) => lift(v, -h).addScaledVector(inward, r);
    const c = back(b, depth, height),
      d = back(a, depth, height);
    const la = lift(a, -0.132),
      lb = lift(b, -0.132);
    lining(a, b, lb, la, 0xabb0b9);
    lining(la, lb, c, d, screen ? soffit : 0x959ea8);
    frame.beam(a, b, 0.056, trim);
    edgeBar(la, lb, 0.034, seam);
    edgeBar(d, c, 0.056, seam);
    // Sheet joints and glazing splines sit almost flush. Use two triangles
    // per strip and reserve closed sections for exposed edge profiles.
    const count = Math.ceil(a.distanceTo(b) / 1.539);
    const joint = b.clone().sub(a).setLength(0.019);
    const proud = (p: T.Vector3) => p.addScaledVector(inward, -0.008);
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const p = proud(between(la, lb, t)),
        q = proud(between(d, c, t));
      lining(p, q, q.clone().add(joint), p.clone().add(joint), seam);
    }
    if (!screen) return;
    const floor = inward.x === 0 ? 5.45 : 0;
    if (c.y <= floor && d.y <= floor) return;
    const top = (v: T.Vector3, w: T.Vector3) =>
      v.y > floor ? v : between(v, w, (floor - v.y) / (w.y - v.y));
    const low = (v: T.Vector3) => v.clone().setY(Math.max(floor, v.y - 6.233));
    const l = top(d, c),
      r = top(c, d);
    const shade = (b.y - a.y) * (b.x - a.x) > 0 ? 0x788eab : 0x56697c;
    glass.face(l, r, low(r), low(l), inward.x === 0 ? shade : 0x627782);
    const spline = joint.clone().setY(0).setLength(0.034);
    for (let j = 0; j < count; j++) {
      const v = proud(between(l, r, j / count)),
        w = v.clone().add(spline);
      if (v.y > floor + 0.02) frame.face(v, low(v), low(w), w, 0x2a3034);
    }
  }

  // Elevation coordinates are in 6.8 m bays and 2.95 m half floors.
  // The high point is off-centre, one bay east of the centre line.
  for (const side of [-1, 1]) {
    const inward = point(0, 0, -side);
    function ribbon(nodes: Node[], setback: number, canopy = false) {
      const path = nodes.map(([k, n]) => point(X(k), Y(n), edge(k, side) + side * setback));
      const width = canopy ? (side === 1 ? 4.86 : 3.01) : 4.411;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i];
        const c = b.clone().addScaledVector(inward, width),
          d = a.clone().addScaledVector(inward, width);
        const drop = canopy ? 2.465 : 0.881;
        const projection = canopy ? (side === 1 ? 3.611 : 2.75) : 1.524;
        panel(a, b, c, d);
        fascia(a, b, inward, projection, drop, !canopy);
        const under = (v: T.Vector3, t: number) => lift(v, -drop).addScaledVector(inward, t);
        lining(under(a, projection), under(b, projection), under(b, width), under(a, width), seam);
        for (const j of [i === 1 ? a : null, i === path.length - 1 ? b : null]) {
          if (j)
            lining(
              j,
              j.clone().addScaledVector(inward, width),
              under(j, width),
              under(j, projection),
              soffit,
            );
        }
      }
    }
    // The deep canopy spans the full six metre central passage.
    ribbon(
      [
        [-3, -0.073],
        [-1, 2],
        [1, -0.073],
      ],
      side === 1 ? 4.9 : 2.89,
      true,
    );
    ribbon(
      [
        [-4.17, 0.0],
        [-3, 1],
        [-2.39, 0.39],
      ],
      1.989,
    );
    ribbon(
      [
        [0.27, 0.0],
        [1, 1],
        [2, 0.0],
        [3, 1],
        [4.04, -0.04],
      ],
      3.138,
    );
    ribbon(
      [
        [-4.04, -0.04],
        [-2, 2],
        [-1.47, 1.47],
      ],
      1.41,
    );
    ribbon(
      [
        [0.05, 0.93],
        [1, 1.88],
        [2, 0.88],
        [3, 1.88],
        [4.25, 0.63],
      ],
      1.682,
    );
    ribbon(
      [
        [-3.09, 1.91],
        [-2, 3],
        [-1, 2],
        [0, 3],
        [1, 2],
        [2, 3],
        [3, 2],
        [4.205, 0.795],
      ],
      0.351,
    );
    ribbon(
      [
        [-2.21, 2.79],
        [-1, 4],
        [0, 3],
        [1, 4],
        [2, 3],
        [3, 4],
        [4.2, 2.8],
      ],
      -1.181,
    );
    ribbon(
      [
        [-1.3, 3.7],
        [0, 5],
        [1, 4],
        [2, 5],
        [3.64, 3.36],
      ],
      -3.092,
    );
    // Small counter-pitched returns reveal the diamond-shaped clerestories.
    for (const [k, n, setback] of [
      [-3, 2, 0.939],
      [-2, 2, 2.378],
      [-2, 3, 0.552],
      [-1, 4, -0.123],
      [0, 2, 2.475],
      [0, 3, 1.657],
      [1, 2, 1.565],
      [1, 4, -0.421],
      [1, 6, -4.032],
      [2, 3, 0.896],
      [3, 4, -0.698],
    ]) {
      ribbon(
        [
          [k - 0.451, n - 0.491],
          [k, n - 0.942],
          [k + 0.451, n - 0.491],
        ],
        setback,
      );
    }
    const crest: Array<Node> = [
      [-4.24, 0.76],
      [-3, 2],
      [-2, 3],
      [-1, 4],
      [0, 5],
      [1, 6],
      [2, 5],
      [3.175, 3.825],
    ];
    for (let i = 1; i < crest.length; i++) {
      const [k, n] = crest[i - 1],
        [j, h] = crest[i];
      const end = (x: number, y: number) =>
        point(X(x), Y(y), edge(x, side) - side * Math.max(0.312, (y - 2) * 1.227, (x - 2) * 4.1));
      const a = end(k, n),
        b = end(j, h);
      const mid = (v: T.Vector3) => v.clone().setZ(0.193 * v.x);
      panel(a, b, mid(b), mid(a));
      fascia(a, b, inward, 1.52, 0.894, true);
      if (i === 1 || i === crest.length - 1) {
        const p = i === 1 ? a : b,
          q = mid(p);
        const inwardX = point(i === 1 ? 1 : -1, 0, 0);
        fascia(p, q, inwardX, 1.51, 0.893, true);
      }
    }
  }
  // The return faces turn the direction of the rows through ninety degrees.
  // At the ends the roof planes step back like the two sides of a valley.
  for (const s of [-1, 1]) {
    const centre = s === 1 ? 4.47 : -7.93;
    const offset = point(-s, 0, 0);
    const levels = s === 1 ? [30.01, 27.51, 25.34, 22.11] : [-30.01, -24.3, -18.3];
    for (const [i, x] of levels.entries()) {
      const length = (s === 1 ? 17.1 : 14.23) - i * 1.84;
      const points = [-3, -2, -1, 0, 1, 2, 3].map((j) => {
        const h = 2.95 * (i + ((j + i) % 2 === 0 ? 1 : 0.068)) + 0.281;
        return point(x, h, centre + (j * length) / 3);
      });
      for (let j = 1; j < points.length; j++) {
        const a = points[j - 1],
          b = points[j];
        const far = (v: T.Vector3) => v.clone().addScaledVector(offset, s === 1 ? 4.88 : 6.14);
        panel(a, b, far(b), far(a), true);
        const drop = (v: T.Vector3) => lift(v, -0.921);
        const lip = (v: T.Vector3) => drop(v).addScaledVector(offset, 1.512);
        fascia(a, b, offset, 1.512, 0.921, true);
        lining(lip(a), lip(b), drop(far(b)), drop(far(a)), seam);
        for (const tip of [j === 1 ? a : null, j === points.length - 1 ? b : null]) {
          if (tip) lining(tip, far(tip), drop(far(tip)), lip(tip), soffit);
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const roof = new T.Mesh(g, tiles());
  roof.castShadow = roof.receiveShadow = true;
  return roof;
}
