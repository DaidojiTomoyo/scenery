import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { sunDirection } from "@/scenes/summer-palace/config/daylight";
import {
  axis,
  eastShorePath,
  foxiangEastLoop,
  foxiangWestLoop,
  landmarks,
  longCorridor,
  lowerAxisPath,
  marbleBoatQuay,
  paiyunEastClimb,
  paiyunWestClimb,
  zhichunCenter,
  zhichunNorthBridge,
  zhichunSouthBridge,
  zhihuiClimb,
  type Point,
} from "@/scenes/summer-palace/config/layout";
import {
  homeId,
  placeName,
  region,
  waypointFromName,
  waypointOrder,
  waypoints,
} from "@/scenes/summer-palace/config/waypoints";
import { grid, readGrid } from "@/scenes/summer-palace/terrain/grid";
import { buildRelief } from "@/scenes/summer-palace/terrain/relief";
import { canSail, canWalk, land, launch, surfaceHeight } from "@/scenes/summer-palace/walk";

function walkLine(points: readonly Point[], label: string) {
  for (let i = 1; i < points.length; i++) {
    const [x0, z0] = points[i - 1];
    const [x1, z1] = points[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      assert.ok(canWalk(x, z), `${label} blocked at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      assert.equal(canSail(x, z), false, `${label} allows boat at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
}

test("颐和园真实 DEM 高程格网反映万寿山、玉泉山与昆明湖基准面", () => {
  const path = "public/summer-palace/terrain.bin";
  if (!existsSync(path)) return;
  const buf = readFileSync(path);
  const heights = readGrid(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  assert.equal(heights.length, grid.width * grid.depth);
  const { sampleRaw, height } = buildRelief(heights);
  assert.ok(sampleRaw(axis.zhihuiHai[0], axis.zhihuiHai[1]) > 50, "万寿山顶应高于水面 50 米以上");
  assert.ok(sampleRaw(landmarks.yufengPagoda[0], landmarks.yufengPagoda[1]) > 85, "玉泉山峰顶应高于 85 米");
  assert.ok(height(0, -100) < 0, "昆明湖中心水面处地形应低于零点");
});

test("北京夏季日照方向按东、上、南坐标自东北经正南转至西北", () => {
  const dawn = sunDirection(6.15);
  const noon = sunDirection(12.2);
  const dusk = sunDirection(18.5);
  assert.ok(dawn[0] > 0 && dawn[1] > 0, "清晨太阳位于东方地平线上");
  assert.ok(noon[1] > dawn[1] && noon[2] > 0, "正午太阳偏南且高度角最高");
  assert.ok(dusk[0] < 0 && dusk[1] > 0, "黄昏太阳落向西方地平线上");
});

test("颐和园一期八处观景点的中文直达、区域映射、步行与泛舟闭环一致", () => {
  assert.equal(homeId, "zhichun");
  assert.equal(waypointFromName(null), homeId);
  assert.equal(waypointFromName("未知景点"), homeId);
  assert.equal(waypointOrder.length, 8);
  for (const id of waypointOrder) {
    const { x, z, yaw, name } = waypoints[id];
    assert.equal(waypointFromName(name), id);
    assert.equal(region(x, z), id);
    assert.equal(placeName(id), name);
    assert.ok(canWalk(x, z), `观景点 ${name} 必须可站立步行`);
    const boat = launch(x, z, yaw);
    assert.ok(boat && canSail(boat.x, boat.z), `观景点 ${name} 泛舟出发点必须位于可通航水域`);
    const shore = land(boat.x, boat.z);
    assert.ok(canWalk(shore[0], shore[1]), `观景点 ${name} 上岸点必须回到可步行岸线`);
  }
});

test("长廊、东堤、知春亭双桥、清晏舫码头与万寿山登顶中轴全程贯通", () => {
  walkLine(longCorridor, "长廊");
  walkLine(marbleBoatQuay, "清晏舫码头");
  walkLine(eastShorePath, "东堤");
  walkLine(zhichunNorthBridge, "知春亭北桥");
  walkLine(zhichunSouthBridge, "知春亭南桥");
  walkLine(lowerAxisPath, "云辉玉宇至排云殿");
  walkLine(paiyunWestClimb, "排云殿西登顶路");
  walkLine(paiyunEastClimb, "排云殿东登顶路");
  walkLine(foxiangWestLoop, "佛香阁西平台");
  walkLine(foxiangEastLoop, "佛香阁东平台");
  walkLine(zhihuiClimb, "智慧海山顶阶");

  // Elevation progression up Longevity Hill
  const hShore = surfaceHeight(axis.yunhui[0], axis.yunhui[1]);
  const hPaiyun = surfaceHeight(axis.paiyunCourt[0], axis.paiyunCourt[1]);
  const hFoxiang = surfaceHeight(-6.27, -634.0);
  const hZhihui = surfaceHeight(-6.63, -688.0);
  assert.ok(hShore < hPaiyun && hPaiyun < hFoxiang && hFoxiang < hZhihui);
  assert.ok(hZhihui >= 55);
});

test("佛香阁、排云殿、清晏舫与知春亭主体阻挡穿模行走与通航", () => {
  for (const [name, p] of [
    ["佛香阁", axis.foxiangPlinth],
    ["排云殿", axis.paiyunHall],
    ["清晏舫", landmarks.marbleBoat],
    ["知春亭", zhichunCenter],
  ] as const) {
    assert.equal(canWalk(p[0], p[1]), false, `${name}中心不可穿模行走`);
    assert.equal(canSail(p[0], p[1]), false, `${name}中心不可通航`);
  }
});
