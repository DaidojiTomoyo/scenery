import survey from "@/public/summer-palace/paths.json";

export type Point = readonly [number, number];
export type PathSpec = {
  points: Point[];
  width: number;
  kind: "corridor" | "stone" | "bridge" | "stair" | "quay";
  heightAt?: (t: number) => number;
};

export const origin = survey.origin as unknown as readonly [number, number];
export const water = survey.water as unknown as {
  kunmingNorth: Point[];
  kunmingSouth: Point[];
  westLake: Point[];
  farmingCove: Point[];
  backLakeWest: Point[];
  suzhouCanal: Point[];
  backLakeEast: Point[];
  xiequPond: Point[];
};
export const islands = survey.islands as unknown as {
  zhichun: Point[];
  zhichunWest: Point[];
  southIslandArc: Point[];
  westCauseway: Point[][];
  suzhouIslet: Point[];
};
export const landmarks = survey.landmarks as unknown as Record<keyof typeof survey.landmarks, Point>;
export const longCorridor = survey.paths.longCorridor as unknown as Point[];
export const seventeenArchBridge = survey.paths.seventeenArchBridge as unknown as Point[];
export const westCausewayBridges = survey.paths.westCausewayBridges as unknown as Record<string, Point[]>;

export const walkSpeed = 1.65;
export const shoreDeckY = 1.05;

export function bearing(from: Point, to: Point) {
  return Math.atan2(from[0] - to[0], from[1] - to[1]);
}

export function pointInPolygon(x: number, z: number, poly: readonly Point[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i],
      [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function segmentProject(x: number, z: number, a: Point, b: Point) {
  const vx = b[0] - a[0],
    vz = b[1] - a[1];
  const len2 = vx * vx + vz * vz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / len2)) : 0;
  const px = a[0] + t * vx,
    pz = a[1] + t * vz;
  return { t, px, pz, d2: (x - px) ** 2 + (z - pz) ** 2 };
}

export function polylineLength(pts: readonly Point[]) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return total;
}

export function polylineSample(pts: readonly Point[], fraction: number): { point: Point; angle: number } {
  const total = polylineLength(pts);
  let target = Math.max(0, Math.min(1, fraction)) * total;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (target <= seg || i === pts.length - 1) {
      const t = seg > 0 ? target / seg : 0;
      return {
        point: [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t],
        angle: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]),
      };
    }
    target -= seg;
  }
  return { point: pts[0], angle: 0 };
}

// ---------------------------------------------------------------------------
// Phase 1 Continuous Walkable Architecture & Elevation Profile
// ---------------------------------------------------------------------------

// Central Imperial Axis elevations (metres above Kunming Lake)
export const axis = {
  yunhui: [8.47, -480.06] as Point,
  paiyunGate: [5.73, -508.28] as Point,
  paiyunCourt: [1.5, -552.0] as Point,
  paiyunHall: [-0.87, -581.86] as Point,
  foxiangPlinth: [-6.27, -653.15] as Point,
  zhihuiHai: [-6.63, -698.63] as Point,
  paiyunY: 6.4,
  foxiangTerraceY: 38.0,
  zhihuiY: 57.5,
};

// Four octagonal lakeside pavilions embedded along the 728m Long Corridor
// (留佳、寄澜、秋水、清遥)
export const corridorPavilions = [0.16, 0.34, 0.64, 0.84].map((t) => polylineSample(longCorridor, t));

// Zhichun Island bridge connections & circular terrace
export const zhichunCenter: Point = [453.07, -384.41];
export const zhichunNorthBridge: Point[] = [
  [468, -424],
  [463, -408],
];
export const zhichunSouthBridge: Point[] = [
  [464, -361],
  [476, -342],
];

// East shore promenade linking Long Corridor east end (邀月门) -> 知春亭 -> 东堤
export const eastShorePath: Point[] = [
  [466.01, -551.79],
  [474, -506],
  [474, -460],
  [468, -424],
  [476, -342],
  [485, -240],
  [488, -110],
  [482, 40],
  [470, 180],
  [444, 290],
];

// West extension from Long Corridor west end -> 清晏舫 (Marble Boat) stone quay
export const marbleBoatQuay: Point[] = [
  [-315.43, -501.77],
  [-332, -508],
  [-345, -516],
  [-353, -523],
];

// Central Imperial Axis climb from 云辉玉宇牌坊 -> 排云门 -> 排云殿前庭 -> 佛香阁高台 -> 智慧海
// Includes east/west bypass terraces around 排云殿 and 佛香阁 so visitors walk cleanly around halls.
export const lowerAxisPath: Point[] = [
  [8.5, -468.5],
  [8.47, -480.06],
  [7.0, -496],
  [5.73, -508.28],
  [3.5, -532],
  [1.5, -552],
];

export const paiyunWestClimb: Point[] = [
  [1.5, -552],
  [-22, -560],
  [-24, -584],
  [-21, -608],
  [-12, -622],
  [-6.27, -635.5],
];

export const paiyunEastClimb: Point[] = [
  [1.5, -552],
  [21, -560],
  [23, -584],
  [18, -608],
  [4, -622],
  [-6.27, -635.5],
];

export const foxiangWestLoop: Point[] = [
  [-6.27, -635.5],
  [-23.5, -636.5],
  [-24.5, -653],
  [-22.5, -672],
  [-6.5, -674],
];

export const foxiangEastLoop: Point[] = [
  [-6.27, -635.5],
  [11.0, -636.5],
  [12.0, -653],
  [10.0, -672],
  [-6.5, -674],
];

export const zhihuiClimb: Point[] = [
  [-6.5, -674],
  [-6.6, -688],
  [-6.63, -692],
];

const bridgeArch = (t: number) => shoreDeckY + 1.15 * Math.sin(Math.PI * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

export const walkPaths: PathSpec[] = [
  // 728m Long Corridor (covered imperial promenade)
  { points: longCorridor, width: 5.4, kind: "corridor", heightAt: () => shoreDeckY },
  // Lakeside terrace joining Long Corridor to 云辉玉宇牌坊
  {
    points: [
      [-19.88, -486.27],
      [8.47, -480.06],
      [30.08, -491.44],
    ],
    width: 8.5,
    kind: "stone",
    heightAt: () => shoreDeckY,
  },
  // Marble Boat waterfront quay
  { points: marbleBoatQuay, width: 6.2, kind: "quay", heightAt: () => shoreDeckY },
  // East shore promenade
  { points: eastShorePath, width: 6.0, kind: "stone", heightAt: () => shoreDeckY },
  // Zhichun Island arched footbridges
  { points: zhichunNorthBridge, width: 4.2, kind: "bridge", heightAt: bridgeArch },
  { points: zhichunSouthBridge, width: 4.2, kind: "bridge", heightAt: bridgeArch },
  // Zhichun Island perimeter walk (linking both bridges around the pavilion)
  {
    points: [
      [463, -408],
      [446, -400],
      [441, -384],
      [446, -369],
      [464, -361],
      [468, -384],
      [463, -408],
    ],
    width: 5.8,
    kind: "stone",
    heightAt: () => shoreDeckY,
  },
  // Lower Central Axis (云辉玉宇 -> 排云门 -> 排云殿前庭)
  {
    points: lowerAxisPath,
    width: 7.4,
    kind: "stair",
    heightAt: (t) => lerp(shoreDeckY, axis.paiyunY, smooth(t)),
  },
  // Twin stone stairways flanking 排云殿 up to 佛香阁观景台
  {
    points: paiyunWestClimb,
    width: 5.0,
    kind: "stair",
    heightAt: (t) => lerp(axis.paiyunY, axis.foxiangTerraceY, smooth(t)),
  },
  {
    points: paiyunEastClimb,
    width: 5.0,
    kind: "stair",
    heightAt: (t) => lerp(axis.paiyunY, axis.foxiangTerraceY, smooth(t)),
  },
  // Upper panoramic terrace circling 佛香阁 plinth
  {
    points: foxiangWestLoop,
    width: 4.8,
    kind: "stone",
    heightAt: () => axis.foxiangTerraceY,
  },
  {
    points: foxiangEastLoop,
    width: 4.8,
    kind: "stone",
    heightAt: () => axis.foxiangTerraceY,
  },
  // Summit steps from behind 佛香阁 up to 智慧海
  {
    points: zhihuiClimb,
    width: 5.6,
    kind: "stair",
    heightAt: (t) => lerp(axis.foxiangTerraceY, axis.zhihuiY, smooth(t)),
  },
];

// Rectangular or circular open plazas where visitors can roam freely
export type Plaza = { x: number; z: number; rx: number; rz: number; y: number };
export const plazas: Plaza[] = [
  // 云辉玉宇临湖御码头广场
  { x: 10.0, z: -480, rx: 19, rz: 14, y: shoreDeckY },
  // 排云殿前庭（全石板墁地直抵汉白玉丹陛基座，不露裸地）
  { x: 0.5, z: -560, rx: 24, rz: 20, y: axis.paiyunY },
  // 佛香阁南观景石台
  { x: -6.27, z: -635.5, rx: 14, rz: 5.5, y: axis.foxiangTerraceY },
  // 智慧海山顶观景坪
  { x: -6.63, z: -689, rx: 12, rz: 5.5, y: axis.zhihuiY },
  // 清晏舫临水石坪（东岸侧望石舫全景，不与船体相交）
  { x: -348, z: -518, rx: 10, rz: 7, y: shoreDeckY },
  // 知春岛石坪（延展至西北临湖观景石台，可临水直望昆明湖、荷塘与万寿山全景）
  { x: 451.5, z: -388.5, rx: 14.8, rz: 20.5, y: shoreDeckY },
];

// Solid building cores that block walking through walls
export type Obstacle = { x: number; z: number; rx: number; rz: number };
export const obstacles: Obstacle[] = [
  // 佛香阁主阁八角底座核心
  { x: -6.27, z: -653.15, rx: 13.5, rz: 13.5 },
  // 排云殿大殿核心
  { x: -0.87, z: -581.86, rx: 16.5, rz: 11.5 },
  // 智慧海殿体
  { x: -6.63, z: -698.63, rx: 9.5, rz: 5.5 },
  // 清晏舫船体（真实南北朝向，船头朝南伸入昆明湖）
  { x: -373.14, z: -532.09, rx: 5.5, rz: 18.2 },
  // 知春亭中心柱阵（可绕亭走动）
  { x: 453.07, z: -384.41, rx: 4.5, rz: 4.5 },
];
