import { library, libraryView } from "./yuebo";
import { lighthouse, lighthouseView, portView, inletView, marinaRegion } from "./harbour";
import { belvedere, galleryView, wharfView } from "../hanling/approach";
import { hanlingViews } from "../hanling/layout";
import { slope, villageWorld, villageLocal, villageAngle, type Point } from "./layout";
import { bearing, gate, gateCenter, offset, pine, pool, statue, stepPoint, ways } from "./survey";

function lookingAt([x, z]: Point, target: Point) {
  return { x, z, yaw: bearing([x, z], target) };
}
function inVillage(view: typeof hanlingViews.hanling) {
  const [x, z] = villageWorld(view.x, view.z);
  return { ...view, x, z, yaw: view.yaw + villageAngle };
}
function byMarina([u, v]: Point, yaw: number) {
  return { x: slope[0] + u, z: slope[1] + v, yaw };
}

export const waypoints = {
  putuo: {
    name: "小普陀",
    ...lookingAt(stepPoint, pool.world(2.6, 0)),
    pitch: 0.075,
    intro: "霞屿临水，正望水上观音",
  },
  shrine: {
    name: "霞屿禅寺",
    ...lookingAt(gate.world(0, 22.2), gateCenter),
    pitch: 0.19,
    intro: "从石坪走近山门，回身望湖",
  },
  guanyin: {
    name: "水上观音",
    ...lookingAt(pool.world(-18.2, 19.5), statue),
    pitch: 0.084,
    intro: "从西侧长桥看鳌首与水榭",
  },
  taogong: {
    name: "陶公堤",
    ...lookingAt(offset(ways[974890576][5], ways[974890576][6], 0.9), ways[974890575][1]),
    pitch: 0.04,
    intro: "沿林荫道，登五孔影月桥",
  },
  yuebo: {
    name: "月波书楼",
    ...lookingAt(libraryView, library.world(-3, 8)),
    pitch: 0.065,
    intro: "沿白石曲桥看书楼倒影，穿过临水长廊",
  },
  pine: {
    name: "松岛",
    ...lookingAt(ways[1195613303][26], pine),
    pitch: 0.09,
    intro: "沿锁岚桥北侧小径登岛入亭",
  },
  sun: {
    name: "日月坡",
    ...byMarina([8.2, -2.85], 1.076),
    pitch: 0.084,
    intro: "从孤树旁远望西北侧的灯塔与帆船港",
  },
  beacon: {
    name: "湖畔灯塔",
    ...lookingAt(lighthouseView, lighthouse),
    pitch: 0.115,
    intro: "沿防波堤走向灯塔，回望帆船港",
  },
  port: {
    name: "帆船港",
    ...lookingAt(portView, [-1751, 3187]),
    pitch: 0.061,
    intro: "沿木浮桥穿行于帆船之间，远眺艺术中心",
  },
  inlet: {
    name: "南岸栈道",
    ...lookingAt(inletView, [-1437, 3372]),
    pitch: 0.025,
    intro: "从内湾看弯桥，沿栈道接入环湖绿道",
  },
  hanling: inVillage(hanlingViews.hanling),
  oldStreet: inVillage(hanlingViews.oldStreet),
  museum: {
    name: "韩岭美术馆",
    ...lookingAt(galleryView, belvedere),
    pitch: 0.14,
    intro: "穿过咖啡厅与展馆之间的通廊到湖边",
  },
  wharf: {
    name: "韩岭码头",
    ...lookingAt(wharfView, [-500, 3174]),
    pitch: 0.012,
    intro: "走上临湖栈桥，沿绿道去韩岭老街",
  },
};
export type WaypointId = keyof typeof waypoints;
export const homeId: WaypointId = "putuo";
export const waypointOrder = Object.keys(waypoints) as WaypointId[];
export function waypointFromName(name: string | null) {
  return waypointOrder.find((id) => waypoints[id].name === name) ?? homeId;
}
export function region(x: number, z: number): WaypointId {
  if (z > 2500) {
    if (x < -900) return marinaRegion(x, z);
    if (x < -305) return "wharf";
    const [u, v] = villageLocal(x, z);
    if (u > -23 && v < -1) return "museum";
    return u < -43 ? "oldStreet" : "hanling";
  }
  if (Math.hypot(x - pine[0], z - pine[1]) < 30) return "pine";
  if (x > -565 && x < -449) {
    const [a, b] = library.local(x, z);
    if (a > -27 && a < 51 && b > -45 && b < 28) return "yuebo";
  }
  if (x < -150 || x > 135) return "taogong";
  if (Math.hypot(x - gateCenter[0], z - gateCenter[1]) < 32) return "shrine";
  const [u, v] = pool.local(x, z);
  return v < 29 && Math.abs(u) < 32 ? "guanyin" : "putuo";
}
export function placeName(id: WaypointId) {
  return waypoints[id].name;
}
