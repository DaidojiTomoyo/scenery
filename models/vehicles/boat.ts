import * as T from "three";
import { createBoatman } from "@/models/characters/boatman";
import { Joinery, brass, grainMap, lift, point, red, tau } from "@/models/joinery";

const oak = 0x985b37,
  varnish = 0xb7804b,
  pitch = 0x372a23;

// A soft patch of dark water next to the hull. Keep it level while the boat rolls.
function hullShadow() {
  const geometry = new T.PlaneGeometry(8.7, 3.4, 20, 12);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  const rgba = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / 4.35;
    const z = pos.getZ(i) / 1.7;
    const falloff = T.MathUtils.smoothstep(x * x + z * z, 0.19, 1);
    rgba.push(1, 1, 1, 0.7 * (1 - falloff));
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    color: 0x10241e,
    transparent: true,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
      vec4 surface = modelMatrix * vec4(transformed, 1.);
      surface.y = .012;
      vec4 mvPosition = viewMatrix * surface;
      gl_Position = projectionMatrix * mvPosition;
    `,
    );
  };
  return new T.Mesh(geometry, material);
}

export function createBoat(rower = true, night?: { value: number }): T.Group {
  const lamp = point(2.1, 1.46, 0.68);
  const paper = 0xe39a50;
  const m = new Joinery(night, (p, hex) => {
    if (hex === paper) return 2.5 - 13 * Math.abs(p.y - lamp.y);
    const d2 = p.distanceToSquared(lamp);
    return (0.25 * Math.max(0, 1 - d2 / 1.8)) / (1 + 12 * d2);
  });
  // Planks follow a common set of transverse frames. The bow is narrower and
  // rises higher than the working deck at the stern.
  const frame = (t: number, side: number, h: number) => {
    const taper = t ** 2 * (0.74 + t * 0.16);
    const width = 0.93 * (1 - taper) * (0.72 + 0.28 * h);
    const y = -0.32 + 0.76 * h + (0.29 + 0.11 * t) * t ** 4;
    return point(t * (3.26 + 0.23 * h), y, side * width);
  };
  const planks = [0x282527, 0x362c28, 0x513d2f, 0x72492d, 0x975d35, 0x775038];
  const steps = 32;
  for (let i = 0; i < steps; i++) {
    const t = (i * 2) / steps - 1,
      u = ((i + 1) * 2) / steps - 1;
    for (const side of [-1, 1]) {
      for (let j = 0; j < planks.length; j++) {
        const h = j / planks.length,
          k = (j + 1) / planks.length;
        m.face(frame(t, side, h), frame(u, side, h), frame(u, side, k), frame(t, side, k), planks[j]);
      }
      m.beam(frame(t, side, 0.68), frame(u, side, 0.68), 0.023, 0xc39356);
      m.beam(frame(t, side, 0.975), frame(u, side, 0.975), 0.09, pitch);
      m.beam(frame(t, side, 1), frame(u, side, 1), 0.048, varnish);
    }
    const h = Math.abs(t + u) > 1.13 ? 0.85 : 0.61;
    m.face(frame(t, -1, h), frame(t, 1, h), frame(u, 1, h), frame(u, -1, h), i % 2 ? oak : 0x884225);
  }
  for (const end of [-1, 1]) {
    m.face(frame(end, -1, 0), frame(end, 1, 0), frame(end, 1, 1), frame(end, -1, 1), oak);
    m.beam(frame(end, -1, 1), frame(end, 1, 1), 0.09, pitch);
    m.face(
      frame(end * 0.5625, -1, 0.61),
      frame(end * 0.5625, 1, 0.61),
      frame(end * 0.5625, 1, 0.85),
      frame(end * 0.5625, -1, 0.85),
      pitch,
    );
  }

  // Four sections of woven bamboo stretched over hoops. The side aprons
  // hang lower over the forward seat, leaving the working deck open.
  // Leave headroom on the working deck for the boatman's full stroke.
  const aft = rower ? -1.52 : -1.86;
  const span = (1.98 - aft) / 4;
  const canopy = (x: number, t: number) => {
    const angle = t * 1.39;
    const sag = 0.024 * Math.sin(((x - aft) * Math.PI) / span) ** 2;
    return point(x, 1.36 + 0.78 * Math.cos(angle) - sag, 1.01 * Math.sin(angle));
  };
  const weave = [0xb7996f, 0xac8f66, 0xb29269, 0xab8b63, 0xb4966c];
  for (let i = 0; i < 32; i++) {
    const a = i / 16 - 1,
      b = (i + 1) / 16 - 1;
    for (let j = 0; j < 8; j++) {
      const x = aft + j * span * 0.5;
      m.face(
        canopy(x, a),
        canopy(x + span * 0.5, a),
        canopy(x + span * 0.5, b),
        canopy(x, b),
        weave[(i * 17 + i * i + j * 3) % weave.length],
        undefined,
        "mat",
      );
    }
    for (let rib = 0; rib <= 4; rib++) {
      const x = aft + rib * span;
      m.beam(canopy(x, a), canopy(x, b), 0.049, pitch);
    }
  }
  for (const x of [-1.6, -0.94, 0.94, 1.6]) {
    m.beam(point(x, 0.18, -0.58), point(x, 0.18, 0.58), 0.095, pitch);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const a = canopy(aft + i * span * 0.25, side),
        b = canopy(aft + (i + 1) * span * 0.25, side);
      m.beam(a, b, 0.046, 0x5d4229);
      if (i < 13) continue;
      const bottom = (p: T.Vector3) => point(p.x, 0.83 + 0.06 * (1.98 - p.x), side * 0.86);
      m.face(a, b, bottom(b), bottom(a), weave[i % weave.length], undefined, "mat");
      m.beam(bottom(a), bottom(b), 0.037, pitch);
    }
    const z = side * 0.75;
    for (const x of [aft + 0.19, aft + 2 * span, 1.79]) {
      m.pole(point(x, 0.17, z), point(x, 1.81, z), 0.038, oak);
      m.pole(point(x, 0.38, z), point(x, 0.49, z), 0.053, pitch);
      m.pole(point(x, 1.59, z), point(x, 1.68, z), 0.048, brass);
    }
    for (const h of [0.53, 0.74, 1.8]) m.beam(point(aft + 0.02, h, z), point(1.96, h, z), 0.06, oak);
    for (const x of [-1.6, -0.94, 0.94, 1.6]) {
      m.beam(point(x, 0.18, side * 0.51), point(x, 0.53, side * 0.51), 0.063, oak);
    }
    for (let i = 0; i < 7; i++) {
      const x = side * (0.95 + i * 0.1);
      m.beam(point(x, 0.52, -0.6), point(x, 0.52, 0.6), 0.096, varnish);
      const h = 0.61 + i * 0.072;
      m.beam(point(side * (1.56 + h * 0.09), h, -0.6), point(side * (1.56 + h * 0.09), h, 0.6), 0.065, oak);
    }
  }
  m.turn(point(0.06, 0.14, 0), 10, oak, [0, 0.19], [0.08, 0.12], [0.44, 0.08], [0.51, 0.21]);
  m.turn(point(0.06, 0.65, 0), 16, varnish, [0, 0.36], [0.055, 0.36]);
  for (const x of [-0.15, 0.27]) m.turn(point(x, 0.705, 0.04), 10, 0xe0dfcf, [0, 0.036], [0.075, 0.049]);

  // Hang a small paper lantern from the forward hoop, clear of the helm.
  if (night) {
    const hook = lift(lamp, 0.35);
    m.pole(point(1.9, 1.8, 0.75), hook, 0.016, pitch, 5);
    m.pole(hook, lift(lamp, 0.13), 0.009, pitch, 5);
    m.turn(lamp, 10, paper, [-0.14, 0.065], [-0.09, 0.11], [0, 0.124], [0.09, 0.11], [0.14, 0.065]);
    for (const h of [-0.155, 0.13]) m.turn(lamp, 10, pitch, [h, 0.079], [h + 0.025, 0.079]);
    m.pole(lift(lamp, -0.15), lift(lamp, -0.26), 0.011, red, 6, 0.024);
  }

  const pivot = rower ? point(-3.14, 1.04, 0.43) : point(-3.14, 0.91, 0.47);
  m.pole(lift(pivot, 0.42 - pivot.y), pivot, 0.044, pitch);
  m.pole(lift(pivot, -0.04), lift(pivot, 0.064), 0.068, brass);
  const body = m.mesh(true, (x, y, z) => {
    const covered =
      (1 - T.MathUtils.smoothstep(Math.abs(x), 1.45, 2.28)) *
      (1 - T.MathUtils.smoothstep(Math.abs(z), 0.7, 0.97));
    const shade = 1 - 0.54 * covered * (1 - T.MathUtils.smoothstep(y, 1.4, 1.78));
    const waterline = 0.38 + 0.62 * T.MathUtils.smoothstep(y, -0.12, 0.25);
    const rib = Math.cos(((x - aft) * tau) / span);
    const edge = T.MathUtils.smoothstep(Math.abs(z), 0.74, 1.01);
    const weathered = 1 - (0.21 * edge + 0.09 * rib) * T.MathUtils.smoothstep(y, 1.29, 1.54);
    return shade * waterline * weathered;
  });
  const boat = new T.Group().add(body, hullShadow());

  // Its mesh origin is the pin in the stern, so yawing only the oar keeps
  // the pin fixed and the blade immersed.
  const oar = new Joinery();
  const blade = point(-1.39, -0.86, 0.02);
  const handle = rower ? point(0.88, 0.54, 0) : point(0.84, 0.51, 0);
  oar.pole(handle, blade, 0.03, varnish, 8, 0.044);
  oar.beam(blade, point(-1.98, -1.23, 0.03), 0.11, oak);
  const paddle = oar.mesh(false);
  paddle.name = "oar";
  paddle.position.copy(pivot);
  if (!rower) paddle.rotation.y = 0.21;
  boat.add(paddle);
  if (rower) boat.add(createBoatman(pivot, handle, blade, grainMap()));
  return boat;
}
