// Local +Z is upstream (southeast). The two polylines follow the entrance
// portions of OSM 985839342 and 56405608. Bank widths and bridge positions
// are visual estimates from the architects' plan, not surveyed cross sections.
type Section = readonly [z: number, x: number, halfWidth: number];
export const banks: readonly Section[] = [
  [0, 0, 13.5],
  [13, 1.6, 11.8],
  [24, 2.8, 11],
  [38, 1.8, 10.9],
  [56, 0, 10.6],
  [65, 0, 10.6],
  [76, -0.7, 10],
  [89, -2.3, 8.3],
  [96, -2.3, 8.3],
  [110, -5, 6.8],
  [119, -8.8, 4.8],
  [126, -8.8, 4.8],
  [136, -14.3, 4.6],
  [145, -19, 4.2],
];
export const quay = 0.89;
export const end = 145;
export const range = { west: -88, east: 52, south: 156 };
export const gate = { x: -60, z: 13, posts: [-5.36, -2.16, 2.16, 5.36] };
export const gardens = [
  { side: 1, z: 19, scale: 1.05 },
  { side: 1, z: 31, scale: 0.94 },
  { side: -1, z: 67, scale: 0.9 },
  { side: 1, z: 99, scale: 0.76 },
  { side: -1, z: 108.6, scale: 0.73 },
];

function section(z: number, i: 1 | 2) {
  for (let k = 1; k < banks.length; k++) {
    const b = banks[k],
      a = banks[k - 1];
    if (z <= b[0]) return a[i] + ((b[i] - a[i]) * Math.max(0, z - a[0])) / (b[0] - a[0]);
  }
  return banks[banks.length - 1][i];
}

export const axis = (z: number) => section(z, 1);
export const width = (z: number) => section(z, 2);
export const shore = (side: number, z: number) => axis(z) + side * width(z);
export const onBank = (side: number, z: number) => shore(side, z) + side * 2.05;
export const street = (z: number) => gate.x - Math.max(0, z - 56) * 0.09;
export const bridges = [
  { z: 60, rise: 0, halfWidth: 2.05 },
  { z: 92, rise: 0, halfWidth: 1.58 },
  { z: 122, rise: 2.18, halfWidth: 1.54 },
].map((b) => ({ ...b, center: axis(b.z), span: width(b.z) + 1.05 }));
export type Crossing = (typeof bridges)[number];

export const hanlingViews = {
  hanling: {
    name: "韩岭水街",
    x: axis(92),
    z: 92,
    yaw: Math.PI - 0.19,
    pitch: -0.018,
    intro: "循水街向里，看鉴湖桥的单孔石拱",
  },
  oldStreet: {
    name: "韩岭老街",
    x: gate.x,
    z: 1.8,
    yaw: Math.PI,
    pitch: 0.266,
    intro: "穿过韩岭牌楼，沿老街往村里走",
  },
};

export function archHeight(x: number, bridge: Crossing) {
  const t = Math.min(1, Math.abs(x) / bridge.span);
  return quay + bridge.rise * (1 - t * t);
}

export const landings = [
  { side: 1, z: 25 },
  { side: -1, z: 47 },
  { side: -1, z: 73 },
  { side: 1, z: 86 },
  { side: -1, z: 104 },
];
export const tread = 0.34,
  riser = 0.15;

export function surfaceHeight(x: number, z: number) {
  for (const bridge of bridges) {
    if (Math.abs(z - bridge.z) <= bridge.halfWidth) return archHeight(x - bridge.center, bridge);
  }
  for (const step of landings) {
    if (Math.abs(z - step.z) > 1.6) continue;
    const d = (shore(step.side, z) - x) * step.side;
    if (d > 0 && d < 7 * tread) return quay - riser * Math.ceil(d / tread);
  }
  return quay;
}

export function canWalk(x: number, z: number) {
  if (z < 0.45 || z > 137) return false;
  const lane = x - street(z);
  if (z < 40 && Math.abs(lane) < 13.5) {
    if (Math.abs(Math.abs(lane) - 10.5) < 1.05 && Math.abs(z - gate.z - 0.65) < 1.78) return false;
    return Math.abs(z - gate.z) > 1.34 || gate.posts.every((u) => Math.abs(lane - u) > 0.89);
  }
  if (Math.abs(lane) <= 1.27) return true;
  const u = x - axis(z),
    w = width(z);
  const d = Math.abs(u) - w;
  for (const bridge of bridges) {
    const dz = Math.abs(z - bridge.z);
    if (Math.abs(x - bridge.center) < bridge.span + 0.3 && dz < bridge.halfWidth + 0.36)
      return dz <= bridge.halfWidth - 0.45;
    if (dz < 1.67 && lane > 0 && u < 0 && d >= 0.5) return true;
  }
  if (d < 0.52)
    return (
      d >= -5 * tread + 0.24 && landings.some((step) => u * step.side > 0 && Math.abs(z - step.z) < 1.25)
    );
  return d <= (z < 54 ? 3.8 : 3.18);
}
