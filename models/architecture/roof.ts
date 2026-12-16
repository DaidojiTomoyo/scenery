import { type Joinery, between, brass, dark, lift, radial, tau } from "@/models/joinery";

export const tiles = [0x526063, 0x475558, 0x505b5b, 0x435051];

// Interpolate each roof between two polygons. The slope flattens toward the
// eaves, while the hips rise more steeply than the center of each facet.
export function roof(
  m: Joinery,
  sides: number,
  y: number,
  inner: number,
  outer: number,
  rise: number,
  sweep: number,
) {
  const pavilion = sides === 6;
  const rows = pavilion ? 6 : 4,
    columns = pavilion ? 24 : 10;
  const thickness = pavilion ? 0.14 : 0.3;
  for (let face = 0; face < sides; face++) {
    const a = (face * tau) / sides,
      b = ((face + 1) * tau) / sides;
    const surface = (t: number, s: number) => {
      const corner = (2 * s - 1) ** 4;
      const radius = inner + (outer - inner) * t + 0.15 * corner * t ** 4;
      const h = y + rise * (1 - t) ** 1.68 + sweep * corner * t ** 3;
      const fluting = pavilion && Math.round(s * columns) % 2 ? 0.018 : 0;
      return between(radial(a, radius, h + fluting), radial(b, radius, h + fluting), s);
    };
    for (let i = 0; i < rows; i++) {
      const t = i / rows,
        t1 = (i + 1) / rows;
      for (let j = 0; j < columns; j++) {
        const s = j / columns,
          s1 = (j + 1) / columns;
        const p = surface(t, s),
          q = surface(t1, s);
        const r = surface(t1, s1),
          u = surface(t, s1);
        m.face(p, q, r, u, tiles[(j + face) % 4], undefined, "tile");
        if (pavilion) {
          m.face(
            lift(p, -thickness),
            lift(q, -thickness),
            lift(r, -thickness),
            lift(u, -thickness),
            j % 2 ? 0x673825 : 0x76402a,
          );
        }
        if (i === rows - 1) {
          m.face(q, r, lift(r, -thickness), lift(q, -thickness), 0x292f2e);
          if (pavilion) m.beam(lift(q, -0.115), lift(r, -0.115), 0.042, 0xaf743b);
          else {
            // A lighter fascia runs just inside the drip edge. Project the
            // rafters below the roof so they read against the dark soffit.
            m.face(lift(q, -0.3), lift(r, -0.3), lift(r, -0.43), lift(q, -0.43), 0xc0884c, 0.14);
            const foot = lift(surface(0.54, s), -0.34);
            m.face(
              foot,
              lift(q, -0.4),
              lift(surface(1, s + 0.021), -0.4),
              lift(surface(0.54, s + 0.021), -0.34),
              j % 2 ? 0x995435 : 0xc58757,
              0.085,
            );
            m.face(foot, lift(q, -0.4), lift(q, -0.05), surface(0.54, s), dark, 0.04);
          }
        }
      }
      m.beam(lift(surface(t, 0), 0.04), lift(surface(t1, 0), 0.04), pavilion ? 0.12 : 0.23, 0x697472);
    }
    const tip = surface(1, 0);
    const hook = radial(a, outer + 0.34, tip.y + 0.35);
    m.pole(tip, hook, 0.095, 0x666d65, 6, 0.025);
    m.pole(tip, lift(tip, -0.33), 0.014, brass, 4);
    m.turn(lift(tip, -0.51), 6, 0xc99342, [0, 0.09], [0.05, 0.068], [0.16, 0.05], [0.2, 0.017]);
  }
}
