import { axis, bearing, landmarks, longCorridor, polylineSample, zhichunCenter, type Point } from "./layout";

function lookingAt(from: Point, target: Point) {
  return { x: from[0], z: from[1], yaw: bearing(from, target) };
}

const corridorMid = polylineSample(longCorridor, 0.56).point;
const corridorAhead = polylineSample(longCorridor, 0.44).point;

export const waypoints = {
  zhichun: {
    name: "知春亭",
    ...lookingAt([458.5, -372.5], [-60, -630]),
    pitch: 0.055,
    intro: "临湖石坪斜望知春亭、万寿山佛香阁与西山玉峰塔全景",
  },
  yunhui: {
    name: "云辉玉宇",
    ...lookingAt([8.5, -467.2], axis.foxiangPlinth),
    pitch: 0.125,
    intro: "由临湖牌楼步入中轴，仰望排云殿与佛香阁",
  },
  paiyun: {
    name: "排云殿",
    ...lookingAt([1.5, -551.0], axis.paiyunHall),
    pitch: 0.145,
    intro: "汉白玉丹陛前仰观重檐黄琉璃大殿",
  },
  foxiang: {
    name: "佛香阁",
    ...lookingAt([-6.27, -634.0], [120, 40]),
    pitch: -0.065,
    intro: "登临高台俯瞰昆明湖烟波与远山塔影",
  },
  zhihui: {
    name: "智慧海",
    ...lookingAt([-6.63, -688.0], [-520, -180]),
    pitch: -0.08,
    intro: "万寿山巅远眺昆明湖、西堤与玉泉山玉峰塔",
  },
  corridor: {
    name: "长廊画境",
    ...lookingAt(corridorMid, corridorAhead),
    pitch: 0.015,
    intro: "漫步七百米彩画长廊，透柱观湖且可避烟雨",
  },
  marbleBoat: {
    name: "清晏舫",
    ...lookingAt([-341.0, -513.5], [-373.5, -532.0]),
    pitch: 0.058,
    intro: "长廊西端临水近观汉白玉双云卷石舫与西洋拱券舱楼",
  },
  eastShore: {
    name: "东堤望山",
    ...lookingAt([488.0, -110.0], axis.foxiangPlinth),
    pitch: 0.04,
    intro: "沿柳荫东堤漫步，隔湖远赏万寿山与玉峰塔",
  },
} as const;

export type WaypointId = keyof typeof waypoints;
export const homeId: WaypointId = "zhichun";
export const waypointOrder = Object.keys(waypoints) as WaypointId[];

export function waypointFromName(name: string | null): WaypointId {
  return waypointOrder.find((id) => waypoints[id].name === name) ?? homeId;
}

const regions = {
  ...waypoints,
  kunmingLake: { name: "昆明湖" },
  longevityHill: { name: "万寿山" },
};
export type RegionId = keyof typeof regions;

export function region(x: number, z: number): RegionId {
  if (Math.hypot(x - zhichunCenter[0], z - zhichunCenter[1]) < 46) return "zhichun";
  if (Math.hypot(x - landmarks.marbleBoat[0], z - landmarks.marbleBoat[1]) < 56) return "marbleBoat";
  if (Math.hypot(x - axis.zhihuiHai[0], z - axis.zhihuiHai[1]) < 26) return "zhihui";
  if (Math.hypot(x - axis.foxiangPlinth[0], z - axis.foxiangPlinth[1]) < 36) return "foxiang";
  if (Math.hypot(x - axis.paiyunHall[0], z - axis.paiyunHall[1]) < 46) return "paiyun";
  if (Math.hypot(x - axis.yunhui[0], z - axis.yunhui[1]) < 34) return "yunhui";
  if (x > 420 && z > -330 && z < 340) return "eastShore";
  if (z < -475 && z > -615 && x > -330 && x < 620) return "corridor";
  if (z < -580) return "longevityHill";
  return "kunmingLake";
}

export function placeName(id: RegionId): string {
  return regions[id].name;
}
