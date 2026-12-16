// Shared by the lake mesh, walking and boating constraints and the visitor map.
// Metres, +x east, -z north. The outlines are hand-drawn, not survey data.
export type Point = [number, number];
export type Trail = { points: Point[]; width: number; kind: "su" | "bai" | "shore" | "island" | "pier" };

export const startZ = 890;
export const coast: Point[] = [
  [0, -1420],
  [95, -1490],
  [266, -1530],
  [512, -1540],
  [729, -1610],
  [940, -1570],
  [1120, -1530],
  [1260, -1480],
  [1470, -1430],
  [1600, -1390],
  [1680, -1300],
  [1800, -1160],
  [1840, -1020],
  [1940, -930],
  [2000, -765],
  [1960, -570],
  [2020, -406],
  [2040, -210],
  [1990, 0],
  [1890, 90],
  [1870, 220],
  [1830, 340],
  [1725, 510],
  [1700, 650],
  [1560, 782],
  [1500, 950],
  [1360, 1040],
  [1300, 1200],
  [1140, 1330],
  [1000, 1370],
  [908, 1450],
  [760, 1490],
  [678, 1420],
  [633, 1280],
  [507, 1130],
  [350, 1120],
  [240, 1160],
  [110, 1260],
  [0, 1340],
  [-100, 1490],
  [-260, 1590],
  [-395, 1500],
  [-475, 1460],
  [-492, 1320],
  [-403, 1210],
  [-430, 1060],
  [-560, 900],
  [-530, 810],
  [-595, 684],
  [-695, 630],
  [-760, 465],
  [-675, 290],
  [-705, 108],
  [-640, 0],
  [-689, -152],
  [-624, -310],
  [-515, -400],
  [-562, -566],
  [-670, -650],
  [-702, -830],
  [-602, -960],
  [-480, -982],
  [-427, -1130],
  [-364, -1290],
  [-240, -1380],
  [-150, -1365],
  [0, -1420],
];

function oval(x: number, z: number, rx: number, rz: number): Point[] {
  const ring: Point[] = [];
  for (let i = 0; i < 32; i++) {
    const t = (i * Math.PI) / 16;
    const scale = 1 + 0.045 * Math.sin(4 * t);
    ring.push([Math.round(x + rx * scale * Math.cos(t)), Math.round(z + rz * scale * Math.sin(t))]);
  }
  return [...ring, ring[0]];
}
export const gushan: Point[] = [
  [202, -1380],
  [300, -1430],
  [485, -1420],
  [610, -1380],
  [690, -1300],
  [662, -1192],
  [615, -1192],
  [500, -1150],
  [370, -1170],
  [281, -1230],
  [193, -1300],
  [202, -1380],
];
export const xiaoying = oval(620, 340, 131, 119);
export const huxin = oval(780, -270, 44, 37);
export const ruan = oval(302, -166, 62, 49);
export const islands = [gushan, xiaoying, huxin, ruan];
export const stoneTowers: Point[] = [
  [562, 520],
  [593, 574],
  [531, 574],
];
export const leifeng: Point = [360, 1200];
export const suBridges = [-1180, -630, -95, 412, 919, 1168];
export const brokenBridge: Point = [1510, -1300];
export const baiZ = brokenBridge[1];

export const trails: Trail[] = [];
function trail(kind: Trail["kind"], width: number, ...points: Point[]) {
  trails.push({ kind, width, points });
}
trail("shore", 6.6, ...coast);
let previous = -1420;
for (const z of suBridges) {
  if (z === 919) {
    // The original detailed section is rotated to face the south-east shore.
    trail("su", 5, [0, previous], [0, 818.1]);
    previous = 974;
  } else {
    trail("su", 5, [0, previous], [0, z - 15]);
    previous = z + 15;
  }
}
trail("su", 5, [0, previous], [0, 1340]);
trail("bai", 6.4, [0, -1420], [202, -1380], [323, baiZ], [1495, baiZ]);
trail("bai", 6.4, [1525, baiZ], [1680, baiZ]);
for (const ring of islands) trail("island", 4.8, ...ring);
trail("island", 4.8, xiaoying[16], [620, 340], xiaoying[0]);
trail("pier", 3.6, xiaoying[24], [620, 340], xiaoying[8]);
trail("pier", 3.6, xiaoying[10], [562, 483], [562, 512]);
trail("pier", 4.2, huxin[8], [780, -213]);
trail("pier", 4, ruan[0], [390, -166]);
trail("pier", 4.2, [350, 1120], [350, 1090]);
trail("pier", 4.2, [1990, 0], [1950, 0]);
trail("pier", 4.2, [-427, -1130], [-352, -1114]);
trail("pier", 4.2, [0, -65], [35, -65]);

export function inside(ring: Point[], x: number, z: number) {
  let hit = false;
  for (let i = 1; i < ring.length; i++) {
    const [ax, az] = ring[i - 1],
      [bx, bz] = ring[i];
    if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az)) hit = !hit;
  }
  return hit;
}
