import { lookout, onRidge } from "@/scenes/west-lake/baoshi/ridge";
import { startZ } from "@/scenes/west-lake/config/geography";
import { onQuyuan, quX, quZ } from "@/scenes/west-lake/quyuan/layout";

// Local position of the bridge on the south causeway.
export const bridgeZ = -29;

type Waypoint = {
  name: string;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  intro: string;
};

// Declaration order is the tour menu order. The keys identify destinations
// everywhere else, so rearranging the menu does not change the map or controls.
export const waypoints = {
  sudi: {
    name: "苏堤春晓",
    x: 1,
    z: startZ,
    yaw: Math.PI + 0.555,
    pitch: -0.055,
    intro: "柳荫下的石板路与摇橹船",
  },
  quyuan: {
    name: "曲院风荷",
    x: quX,
    z: quZ + 27,
    yaw: 0,
    pitch: 0.045,
    intro: "沿石拱桥穿过荷塘，入水榭",
  },
  lotusHall: {
    name: "听荷轩",
    x: quX,
    z: quZ,
    yaw: Math.PI / 2,
    pitch: -0.065,
    intro: "穿过水榭，沿西侧小桥寻碑",
  },
  lotusGallery: {
    name: "荷香长廊",
    x: quX + 22,
    z: quZ + 19,
    yaw: 1.17,
    pitch: -0.106,
    intro: "透过廊柱看荷，沿曲桥绕行",
  },
  santan: {
    name: "三潭印月",
    x: 562,
    z: 510.6,
    yaw: Math.PI,
    pitch: -0.09,
    intro: "小瀛洲南面近观三座石塔",
  },
  pinghu: {
    name: "平湖秋月",
    x: 639,
    z: -1191.8,
    yaw: Math.PI,
    pitch: 0.087,
    intro: "穿过月洞门，沿曲桥访碑亭",
  },
  baoshi: {
    name: "宝石流霞",
    x: lookout[0],
    z: lookout[1],
    yaw: Math.atan2(55, -30),
    pitch: 0.082,
    intro: "保俶塔旁俯看西湖，沿石阶下山",
  },
  moonView: {
    name: "临湖赏月",
    x: 650,
    z: -1145,
    yaw: Math.PI + 0.08,
    pitch: 0.04,
    intro: "御书楼前看湖，试试月夜",
  },
  brokenBridge: {
    name: "断桥残雪",
    x: 1510,
    z: -1300,
    yaw: 1.95,
    pitch: -0.08,
    intro: "沿白堤往西望孤山",
  },
  leifeng: {
    name: "雷峰夕照",
    x: 350,
    z: 1093,
    yaw: Math.PI + 0.09,
    pitch: 0.24,
    intro: "南岸栈桥仰望塔檐",
  },
  huxinting: {
    name: "湖心亭",
    x: 780,
    z: -214,
    yaw: 0,
    pitch: 0.08,
    intro: "从岛南栈桥看重檐亭",
  },
  ruandun: {
    name: "阮墩环碧",
    x: 386,
    z: -166,
    yaw: 1.52,
    pitch: 0.01,
    intro: "登上阮公墩的环岛小径",
  },
  sixBridges: {
    name: "苏堤六桥",
    x: 0,
    z: -95,
    yaw: -0.29,
    pitch: -0.11,
    intro: "沿长堤向北去白堤",
  },
  hubin: {
    name: "湖滨晴雨",
    x: 1954,
    z: 0,
    yaw: 1.4,
    pitch: -0.05,
    intro: "从东岸码头看外西湖",
  },
  stoneBridge: {
    name: "石桥望湖",
    x: 0,
    z: startZ - bridgeZ,
    yaw: Math.PI + 0.58,
    pitch: -0.084,
    intro: "从桥顶望向南岸雷峰塔",
  },
  yingbo: {
    name: "映波荷塘",
    x: 1.8,
    z: startZ + 58,
    yaw: Math.PI + 1.3,
    pitch: -0.16,
    intro: "近看荷花与浮叶",
  },
  lakesidePavilion: {
    name: "湖畔亭",
    x: 18,
    z: startZ - 19.16,
    yaw: Math.PI + 0.69,
    pitch: -0.03,
    intro: "沿栈桥入亭听水",
  },
  willowGarden: {
    name: "柳荫小园",
    x: 0,
    z: startZ - 54.3,
    yaw: 0,
    pitch: -0.075,
    intro: "经过石碑继续往北走",
  },
} satisfies Record<string, Waypoint>;

export type WaypointId = keyof typeof waypoints;
export const homeId: WaypointId = "sudi";
export const waypointOrder = Object.keys(waypoints) as WaypointId[];

// A single map label represents nearby viewpoints. Offsets in world metres
// keep labels aligned with their markers as the map changes size.
export const mapLabels = [
  ["sudi", -114, 40],
  ["sixBridges", -108, 56],
  ["quyuan", -98, 28],
  ["pinghu", 0, -129],
  ["brokenBridge", 95, 44],
  ["hubin", -110, 24],
  ["leifeng", 0, 194],
  ["santan", 100, 40],
  ["huxinting", 118, 34],
  ["ruandun", 0, -151],
  ["baoshi", 0, -122],
] as const satisfies ReadonlyArray<readonly [id: WaypointId, dx: number, dz: number]>;

export function waypointFromName(name: string | null): WaypointId {
  return waypointOrder.find((id) => waypoints[id].name === name) ?? homeId;
}

const regions = {
  ...waypoints,
  shore: { name: "环湖步道" },
  baidi: { name: "白堤" },
  xiaoyingzhou: { name: "小瀛洲" },
  gushan: { name: "孤山" },
};
export type RegionId = keyof typeof regions;

export function region(x: number, z: number): RegionId {
  if (onRidge(x, z)) return "baoshi";
  if (onQuyuan(x, z)) {
    const { lotusHall, lotusGallery } = waypoints;
    if (Math.abs(x - lotusHall.x) <= 6 && Math.abs(z - lotusHall.z) <= 4) return "lotusHall";
    if (Math.abs(x - lotusGallery.x) <= 1.2 && Math.abs(z - lotusGallery.z) < 7.5) return "lotusGallery";
    return "quyuan";
  }

  // These two interiors have precise bounds inside Quyuan. Other places
  // remain visible on the compass within 72 metres of their viewpoints.
  let nearest: WaypointId | undefined;
  let best = 72 ** 2;
  for (const id of waypointOrder) {
    if (id === "lotusHall" || id === "lotusGallery") continue;
    const point = waypoints[id];
    const distance = (x - point.x) ** 2 + (z - point.z) ** 2;
    if (distance < best) {
      best = distance;
      nearest = id;
    }
  }
  if (nearest) return nearest;
  if (Math.abs(x) < 4 && z > -1421 && z < 1341) return "sixBridges";
  if (Math.abs(z + 1300) < 4 && x > 700 && x < 1680) return "baidi";
  if (Math.hypot(x - 620, z - 340) < 149) return "xiaoyingzhou";
  if (x > 185 && x < 696 && z < -1140 && z > -1435) return "gushan";
  return "shore";
}

export function placeName(id: RegionId): string {
  return regions[id].name;
}
