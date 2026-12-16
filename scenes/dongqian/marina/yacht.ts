import { Joinery, point, lift, between } from "@/models/joinery";

// Hull sections run from the transom towards the bow along +X. The two
// curved sails are cut separately so both tacks read from the hilltop.
export function yacht(stripe: number, moored: boolean, openCockpit = false) {
  const m = new Joinery();
  const white = 0xf6f4e8,
    metal = 0xc3c7c3,
    blue = 0x224158;
  const hull = [
    [-3.7, 0.83, 0.76],
    [-2.8, 1.12, 0.68],
    [-0.8, 1.24, 0.64],
    [1.2, 1.09, 0.69],
    [3, 0.51, 0.81],
    [4.12, 0.015, 0.93],
  ];
  const section = ([x, w, y]: number[], side: number) => [
    point(x * 0.87, -0.4, side * w * 0.46),
    point(x * 0.96, 0.12, side * w * 0.86),
    point(x * 0.98, 0.225, side * w * 0.92),
    point(x, y, side * w),
    point(x, y + 0.03, 0),
  ];
  const head = point(0.3, openCockpit ? 8.47 : 9.46, 0);
  const roof = openCockpit ? 0.96 : 1.26;
  const aft = openCockpit ? -0.37 : -1.63;
  const hatch = point(aft, roof, 0);
  for (const side of [-1, 1]) {
    for (let i = 1; i < hull.length; i++) {
      const a = section(hull[i - 1], side),
        b = section(hull[i], side);
      for (let j = 0; j < 4; j++)
        m.face(a[j], b[j], b[j + 1], a[j + 1], [blue, stripe, white, 0xe5d9c2][j]);
      m.pole(a[3], b[3], 0.036, metal, 4);
      m.pole(a[3], lift(a[3], 0.44), 0.019, metal, 4);
      m.pole(lift(a[3], 0.44), lift(b[3], 0.44), 0.009, blue, 4);
      // Narrow cove stripe follows the sheer rather than the waterline.
      const line = (p: typeof head, h: number) => lift(p, h).add(point(0, 0, side * 0.007));
      m.face(line(a[3], -0.048), line(b[3], -0.048), line(b[3], -0.083), line(a[3], -0.083), stripe);
    }
    const a = section(hull[0], side);
    m.face(a[0], a[3], a[4], point(-3.2, -0.4, 0), white);
    const p = point(aft - 0.07, 0.66, side * 0.78),
      q = point(1.57, 0.74, side * 0.66);
    const r = point(1.1, roof, side * 0.53),
      t = point(aft, roof, side * 0.57);
    m.face(p, q, r, t, white);
    m.face(t, r, point(1.14, roof, 0), hatch, white);
    m.face(p, t, hatch, point(aft - 0.07, 0.67, 0), white);
    m.face(q, r, point(1.14, roof, 0), point(1.65, 0.74, 0), openCockpit ? white : 0x92aebe);
    for (let i = 0; i < (openCockpit ? 1 : 3); i++) {
      const window = (f: number, h: number) =>
        between(between(p, q, f), between(t, r, f), h).add(point(0, 0, 0.021 * side));
      const f = 0.08 + i * 0.29;
      m.face(window(f, 0.4), window(f + 0.244, 0.4), window(f + 0.244, 0.87), window(f, 0.87), blue);
    }
    const spreader = point(0.12, head.y * 0.56, side * 1.04);
    m.pole(head, spreader, 0.012, metal, 4);
    m.pole(spreader, point(-0.15, 0.68, 1.17 * side), 0.012, metal, 4);
    m.pole(point(0.3, spreader.y, 0), spreader, 0.028, metal, 4);
    // Teak seat slats surround the recessed cockpit. The companionway
    // stays visible when looking over the transom from a neighbouring berth.
    const seat = (x: number, d: number, h: number) => point(x, h, side * d);
    m.beam(seat(-3.34, 0.63, 0.79), seat(aft - 0.15, 0.67, 0.79), 0.212, white);
    m.face(
      seat(-3.4, 0.517, 0.902),
      seat(-3.4, 0.749, 0.902),
      seat(aft - 0.13, 0.789, 0.902),
      seat(aft - 0.13, 0.557, 0.902),
      0xaf885c,
    );
    if (moored) {
      for (const [x, w] of [
        [-1.46, 1.32],
        [1.01, 1.225],
      ]) {
        const f = point(x, 0.12, side * w);
        m.pole(lift(f, 0.43), seat(x, w - 0.13, 1.08), 0.013, blue, 4);
        m.turn(f, 5, 0xe0e2de, [0, 0.055], [0.069, 0.103], [0.357, 0.103], [0.425, 0.052]);
      }
    }
  }
  m.face(
    point(aft - 0.094, 0.706, -0.34),
    point(aft - 0.094, 0.706, 0.34),
    point(aft - 0.026, roof - 0.032, 0.34),
    point(aft - 0.026, roof - 0.032, -0.34),
    blue,
  );
  m.beam(point(-3.69, 0.21, 0), point(-3.69, 1.04, 0), 0.082, metal);
  m.beam(point(-3.71, 1.04, 0), point(-2.45, 1.03, 0.16), 0.075, 0x9b6c43);
  m.pole(point(0.3, roof - 0.015, 0), head, 0.063, metal, 8, 0.033);
  const boom = point(-3.24, 1.68, moored ? 0 : 0.98);
  m.pole(boom, point(0.3, 1.68, 0), 0.07, metal);
  m.pole(head, point(4.11, 0.9, 0), 0.014, blue, 5);
  m.pole(head, point(-3.62, 0.76, 0), 0.012, blue, 5);
  if (moored) {
    const cover = openCockpit ? 0x697c88 : 0x194366;
    m.pole(lift(boom, 0.12), point(0.3, 1.83, 0), 0.13, cover, 8, 0.18);
    for (let i = 0; i < 4; i++)
      m.pole(point(-3 + i * 0.85, 1.82, 0), point(-2.95 + i * 0.85, 1.82, 0), 0.14 + i * 0.014, white, 6);
    m.pole(
      point(4.08, 1.03, 0),
      between(head, point(4.11, 0.9, 0), 0.09),
      0.052,
      openCockpit ? white : cover,
      5,
      0.028,
    );
    m.pole(lift(boom, 0.16), head, 0.009, metal, 4);
  } else {
    for (const jib of [false, true]) {
      const foot = jib ? point(3.91, 1, 0) : point(0.23, 1.78, 0);
      const end = jib ? point(0.5, 1.5, -0.73) : lift(boom, 0.1);
      const sail = (s: number, t: number) => {
        const p = between(between(foot, end, s), head, t);
        p.z += (jib ? -0.46 : 0.62) * Math.sin(s * Math.PI) * (1 - t * t);
        return p;
      };
      for (let k = 0; k < 15; k++)
        for (let i = 0; i < 6; i++) {
          const a = i / 6,
            b = (i + 1) / 6,
            c = k / 15,
            d = (k + 1) / 15;
          m.face(
            sail(a, c),
            sail(b, c),
            sail(b, d),
            sail(a, d),
            k === 2 || (!jib && k === 11) ? stripe : white,
          );
          if (k > 0 && k % 3 === 0) {
            const seam = (u: number, v: number) => sail(u, v).add(point(0, 0, jib ? -0.006 : 0.006));
            m.face(seam(a, c), seam(b, c), seam(b, c + 0.004), seam(a, c + 0.004), 0xbdbdaf);
          }
        }
    }
  }
  return m.mesh(false);
}
