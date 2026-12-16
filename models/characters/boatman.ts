import * as T from "three";

const tau = 2 * Math.PI;
const stroke = 0.205;
const Y = new T.Vector3(0, 1, 0);
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const lerp = (a: T.Vector3, b: T.Vector3, t: number) => a.clone().lerp(b, t);
const offset = (p: T.Vector3, x: number, y: number, z: number) => p.clone().add(V(x, y, z));

type Ring = [center: T.Vector3, width: number, depth: number, light?: number];

// Build one indexed surface for the full figure. In arm and leg sections
// the cross sections follow the bend of the joint. Cloth folds spiral a
// little around the limb instead of forming evenly spaced horizontal bands.
function pose(pivot: T.Vector3, handle: T.Vector3, blade: T.Vector3, sway: number) {
  const xyz: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    faces: number[] = [];
  const color = new T.Color();

  function loft(hex: number, rings: Ring[], sides = 10, folds = 0, hat = false) {
    color.setHex(hex);
    const start = xyz.length / 3;
    const axis = rings[rings.length - 1][0].clone().sub(rings[0][0]).normalize();
    const reference = Math.abs(axis.x) < 0.82 ? V(1, 0, 0) : V(0, 0, 1);
    for (let i = 0; i < rings.length; i++) {
      const [p, w, d, light = 1] = rings[i];
      const tangent = hat
        ? Y
        : rings[Math.min(i + 1, rings.length - 1)][0]
            .clone()
            .sub(rings[Math.max(0, i - 1)][0])
            .normalize();
      const v = new T.Vector3().crossVectors(reference, tangent).normalize();
      const u = new T.Vector3().crossVectors(tangent, v);
      for (let j = 0; j < sides; j++) {
        const a = (j * tau) / sides;
        const fold = folds * (Math.sin(4 * a + i * 0.47) + 0.57 * Math.cos(3 * a - i * 0.61));
        const r = 1 + fold;
        const x = w * Math.cos(a) * r,
          z = d * Math.sin(a) * r;
        const point = p.clone().addScaledVector(u, x).addScaledVector(v, z);
        point.y += hat ? -0.105 * z + 0.057 * x : fold * d * 0.75;
        xyz.push(point.x, point.y, point.z);
        const shade = light * (1 + 1.7 * fold) * (hat && j % 2 ? 0.91 : 1);
        colors.push(shade * color.r, shade * color.g, shade * color.b, hat ? 1 : 0);
        uv.push(hat ? 2.6 * x : j / sides, hat ? 2.6 * z : i * 0.093);
        if (!i) continue;
        const a0 = start + (i - 1) * sides + j;
        const a1 = start + (i - 1) * sides + ((j + 1) % sides);
        faces.push(a0, a0 + sides, a1, a1, a0 + sides, a1 + sides);
      }
    }
    // The narrow binding wraps the rim, leaving the underside open.
    if (hat && rings.length === 2) return;
    const end = start + (rings.length - 1) * sides;
    for (let i = 1; i + 1 < sides; ++i) {
      faces.push(start, start + i, start + i + 1, end, end + i + 1, end + i);
    }
  }

  const indigo = 0x466782,
    trousers = 0x303f4e,
    skin = 0xbf8058,
    binding = 0x27394a;
  const hip = V(-2.703, 1.248 - 0.018 * sway, -0.083 - 0.024 * sway);
  const chest = V(-2.726 + 0.024 * sway, 1.724 + 0.029 * sway, 0.043 - 0.105 * sway);
  const back = (t: number) => lerp(hip, chest, t);
  const neck = offset(chest, 0.006, 0.055, 0.034);

  for (const side of [-1, 1]) {
    // The working deck curves up by four centimetres below the aft foot.
    const sole = side < 0 ? V(-2.926, 0.427, 0.014) : V(-2.446, 0.378, -0.095);
    const ankle = offset(sole, 0, 0.092, -0.045);
    const thigh = offset(hip, side * 0.093, 0, 0);
    const knee = offset(lerp(ankle, thigh, 0.485), side * 0.025, -0.02, 0.084 - 0.022 * sway);
    const low = (t: number) => lerp(ankle, knee, t);
    const high = (t: number) => lerp(knee, thigh, t);
    loft(0x222628, [
      [sole, 0.055, 0.136, 0.44],
      [offset(sole, 0, 0.024, 0), 0.056, 0.139],
      [offset(sole, 0, 0.053, 0), 0.054, 0.126],
      [ankle, 0.047, 0.064],
    ]);
    loft(
      trousers,
      [
        [low(-0.07), 0.066, 0.073, 0.72],
        [low(0.025), 0.072, 0.074],
        [low(0.13), 0.063, 0.065, 0.69],
        [low(0.26), 0.079, 0.076],
        [low(0.68), 0.078, 0.086],
        [low(0.91), 0.071, 0.077, 0.71],
        [knee, 0.075, 0.088],
        [high(0.11), 0.082, 0.094, 0.85],
        [high(0.63), 0.098, 0.11],
        [high(1.09), 0.107, 0.116, 0.64],
      ],
      10,
      0.065,
    );
  }

  loft(
    indigo,
    [
      [back(-0.18), 0.209, 0.148, 0.65],
      [back(-0.14), 0.216, 0.157],
      [back(0.05), 0.19, 0.138, 0.9],
      [back(0.24), 0.172, 0.117, 0.7],
      [back(0.32), 0.188, 0.139],
      [back(0.39), 0.18, 0.13, 0.75],
      [back(0.49), 0.188, 0.137],
      [back(0.78), 0.208, 0.15],
      [back(0.97), 0.228, 0.128, 0.93],
      [back(1.05), 0.192, 0.102, 0.8],
      [neck, 0.087, 0.084, 0.55],
    ],
    16,
    0.042,
  );
  loft(
    binding,
    [
      [back(0.155), 0.193, 0.138],
      [back(0.245), 0.184, 0.128],
    ],
    14,
  );
  loft(skin, [
    [neck, 0.063, 0.068, 0.59],
    [offset(neck, 0, 0.128, 0.04), 0.056, 0.068, 0.71],
  ]);
  loft(0x355269, [
    [back(1.049), 0.102, 0.098],
    [offset(neck, 0, 0.035, 0.01), 0.079, 0.075],
  ]);

  for (const side of [-1, 1]) {
    // Derive both grips from the actual shaft. Solve the elbow on the
    // intersection circle of two spheres centered at shoulder and grip.
    const grip = lerp(handle, blade, side < 0 ? 0.192 : 0.047)
      .applyAxisAngle(Y, sway * stroke)
      .add(pivot);
    const shoulder = offset(chest, side * 0.191, -0.008, -side * sway * 0.029);
    const reach = grip.clone().sub(shoulder);
    const dist = reach.length();
    reach.normalize();
    const bend = V(side * 0.38, -1, -0.52);
    bend.addScaledVector(reach, -bend.dot(reach)).normalize();
    const along = (dist * dist + 0.308 ** 2 - 0.341 ** 2) / (2 * dist);
    const elbow = shoulder
      .clone()
      .addScaledVector(reach, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, 0.308 ** 2 - along ** 2)));
    const upper = (t: number) => lerp(shoulder, elbow, t);
    const lower = (t: number) => lerp(elbow, grip, t);
    loft(
      indigo,
      [
        [upper(-0.11), 0.062, 0.058],
        [upper(0.069), 0.087, 0.091],
        [upper(0.43), 0.081, 0.076],
        [upper(0.82), 0.068, 0.07, 0.78],
        [elbow, 0.076, 0.077],
        [lower(0.13), 0.071, 0.07, 0.81],
        [lower(0.22), 0.081, 0.074],
      ],
      10,
      0.047,
    );
    loft(
      0x648094,
      [
        [lower(0.17), 0.079, 0.079],
        [lower(0.32), 0.073, 0.074],
      ],
      10,
      0.04,
    );
    loft(skin, [
      [lower(0.23), 0.052, 0.051, 0.68],
      [lower(0.49), 0.049, 0.048],
      [lower(0.83), 0.032, 0.035],
      [lower(0.96), 0.036, 0.035],
    ]);
    loft(skin, [
      [lower(0.835), 0.035, 0.035],
      [grip, 0.056, 0.048],
      [lower(1.12), 0.046, 0.042],
      [lower(1.147), 0.034, 0.025, 0.8],
    ]);
  }

  const head = offset(neck, 0.012, 0.152, 0.074);
  const face = (h: number, front = 0) => offset(head, 0.26 * front, h, front);
  loft(
    skin,
    [
      [face(-0.097, 0.028), 0.046, 0.052],
      [face(-0.066), 0.072, 0.085],
      [face(-0.014), 0.083, 0.103, 0.81],
      [face(0.035), 0.086, 0.106, 0.57],
      [face(0.093), 0.069, 0.079, 0.42],
    ],
    12,
  );
  loft(
    0x312721,
    [
      [face(-0.069, -0.054), 0.062, 0.058],
      [face(0.002, -0.035), 0.092, 0.091],
      [face(0.086, -0.007), 0.09, 0.114],
      [face(0.119), 0.047, 0.07],
    ],
    12,
  );
  loft(
    0xa96f4b,
    [
      [face(-0.028, 0.097), 0.02, 0.023],
      [face(0.016, 0.097), 0.009, 0.009],
    ],
    6,
  );
  for (const side of [-1, 1]) {
    const ear = offset(head, side * 0.082, -0.021, -0.018 * side);
    loft(
      0xac6743,
      [
        [ear, 0.012, 0.014],
        [offset(ear, 0, 0.05, 0), 0.015, 0.02],
      ],
      6,
    );
    loft(
      0x553e2a,
      [
        [offset(head, side * 0.031, -0.106, 0.048), 0.005, 0.005],
        [offset(head, side * 0.151, 0.045, 0.022), 0.005, 0.005],
      ],
      4,
    );
  }
  // The brim has its own dark binding and a woven underside.
  loft(
    0xd9aa66,
    [
      [face(0.017), 0.095, 0.095, 0.48],
      [face(-0.035), 0.332, 0.332, 0.63],
      [face(-0.023), 0.334, 0.334],
      [face(0.034), 0.204, 0.204],
      [face(0.147), 0.049, 0.049],
      [face(0.156), 0.023, 0.023],
    ],
    32,
    0,
    true,
  );
  loft(
    0x82582e,
    [
      [face(-0.036), 0.336, 0.336],
      [face(-0.022), 0.336, 0.336],
    ],
    32,
    0,
    true,
  );

  const geometry = new T.BufferGeometry();
  geometry.setIndex(faces);
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function createBoatman(pivot: T.Vector3, handle: T.Vector3, blade: T.Vector3, texture: T.Texture) {
  const geometry = pose(pivot, handle, blade, 0);
  const poses = [-0.5, -1, 0.5, 1].map((s) => pose(pivot, handle, blade, s));
  geometry.morphAttributes.position = poses.map((g) => g.attributes.position);
  geometry.morphAttributes.normal = poses.map((g) => g.attributes.normal);
  const material = new T.MeshLambertMaterial({ map: texture, vertexColors: true, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      vec4 grain = texture2D(map, vMapUv);
      diffuseColor.rgb *= mix(0.73 + 0.32 * grain.a, grain.g, vColor.a);
    `,
    );
  };
  const person = new T.Mesh(geometry, material);
  person.name = "boatman";
  person.receiveShadow = true;
  return person;
}

// Mesh.clone shares the geometry, material and GPU morph texture. Only the
// four weights are per boat, including for the mirrored view of the lake.
export function animateBoatman(craft: T.Group, phase: number) {
  const oar = craft.getObjectByName("oar");
  const person = craft.getObjectByName("boatman");
  if (!oar || !(person instanceof T.Mesh) || !person.morphTargetInfluences) return;
  const sway = Math.sin(phase);
  oar.rotation.y = stroke * sway;
  const weights = person.morphTargetInfluences;
  const i = sway < 0 ? 0 : 2;
  const amount = 2 * Math.abs(sway);
  weights.fill(0);
  weights[i] = 1 - Math.abs(amount - 1);
  weights[i + 1] = Math.max(0, amount - 1);
}
