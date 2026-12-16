import assert from "node:assert/strict";
import test from "node:test";
import { createMotion } from "@/engine/physics/motion";
import {
  lighthouse,
  slopePath,
  pierLink,
  lighthouseView,
  cycleway,
  road,
  bayBridge,
  bridgeLength,
  links,
  portView,
  inletView,
} from "@/scenes/dongqian/config/harbour";
import { groveTree, hill, hillLanding } from "@/scenes/dongqian/config/riyue";
import { slope, walkSpeed, villageWorld, type Point } from "@/scenes/dongqian/config/layout";
import {
  offset as interpolate,
  distance2,
  segment,
  perimeter,
  docks,
  bridges,
  causewayLine,
  level,
  pool,
  statue,
  stepPoint,
  steps,
  westPier,
  ways,
} from "@/scenes/dongqian/config/survey";
import { sunDirection } from "@/scenes/dongqian/config/daylight";
import { library, approach, westPath, eastPath, moonBridge, gallery } from "@/scenes/dongqian/config/yuebo";
import { gardenPaths, westWing, eastWing, deckBed, prayerTree } from "@/scenes/dongqian/config/routes";
import {
  homeId,
  placeName,
  region,
  waypointFromName,
  waypointOrder,
  waypoints,
} from "@/scenes/dongqian/config/waypoints";
import {
  greenway,
  pierLinks,
  ringRoad,
  boarding,
  belvedere,
  galleryView,
  museum,
  museumCenter,
  museumCourt,
  pines,
  bollards,
  parapets,
  roadWidth,
  wharfView,
  jetty,
  wharf,
  crossings,
} from "@/scenes/dongqian/hanling/approach";
import * as hanling from "@/scenes/dongqian/hanling/layout";
import { coast, isWater } from "@/scenes/dongqian/terrain/coast";
import { advance, canSail, canWalk, land, launch, surfaceHeight } from "@/scenes/dongqian/walk";

function offset([x, z]: Point) {
  return (u: number, v: number): Point => [x + u, z + v];
}
const atMarina = offset(slope);
const atVillage = villageWorld;

// Follow the centreline in short steps through the same collision solver as the player.
function walk(start: Point, ...turns: Point[]) {
  const position = { x: start[0], z: start[1] };
  let height = surfaceHeight(...start);
  assert.ok(canWalk(...start));
  for (const [u, v] of turns) {
    const dx = u - position.x,
      dz = v - position.z;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < steps; i++) {
      advance(position, dx / steps, dz / steps, false);
      const { x, z } = position;
      const next = surfaceHeight(x, z);
      assert.ok(canWalk(x, z) && !canSail(x, z), `步道和航道重叠或中断 (${x}, ${z})`);
      assert.ok(Math.abs(next - height) < 0.2, `路面高度跳变 (${x}, ${z})`);
      height = next;
    }
    assert.ok(Math.hypot(u - position.x, v - position.z) < 1e-6, `无法抵达 (${u}, ${v})`);
  }
}

test("东钱湖十四个观景点的中文链接、菜单和现场位置一致", () => {
  assert.equal(homeId, "putuo");
  assert.equal(waypointFromName(null), homeId);
  assert.equal(waypointFromName("苏堤春晓"), homeId);
  const links = {
    putuo: "小普陀",
    shrine: "霞屿禅寺",
    guanyin: "水上观音",
    taogong: "陶公堤",
    yuebo: "月波书楼",
    pine: "松岛",
    sun: "日月坡",
    beacon: "湖畔灯塔",
    port: "帆船港",
    inlet: "南岸栈道",
    hanling: "韩岭水街",
    oldStreet: "韩岭老街",
    museum: "韩岭美术馆",
    wharf: "韩岭码头",
  };
  assert.equal(waypointOrder.length, 14);
  assert.deepEqual(new Set(waypointOrder), new Set(Object.keys(links)));
  for (const id of waypointOrder) {
    const { x, z } = waypoints[id];
    const query = new URLSearchParams("place=" + encodeURIComponent(links[id]));
    assert.equal(waypointFromName(query.get("place")), id);
    assert.equal(region(x, z), id);
    assert.equal(placeName(id), links[id]);
  }
});

test("东钱湖各观景点均能步行、泛舟并在附近上岸", () => {
  for (const { x, z, name, yaw } of Object.values(waypoints)) {
    assert.ok(canWalk(x, z) && !canSail(x, z), name);
    const boat = launch(x, z, yaw);
    assert.ok(boat && canSail(boat.x, boat.z) && !canWalk(boat.x, boat.z), name);
    const [u, v] = land(boat.x, boat.z);
    assert.ok(canWalk(u, v) && !canSail(u, v), name);
    assert.ok(Math.hypot(u - boat.x, v - boat.z) < 60, name);
  }
});

test("观音和三段桥梁按地理坐标投影，保留实际转折和米制长度", () => {
  assert.ok(Math.abs(statue[0] - (121.6639789 - 121.663888889) * 96710.93) < 0.02);
  assert.ok(Math.abs(statue[1] - (29.766944444 - 29.7677541) * 110848.52) < 0.02);
  assert.deepEqual(
    bridges.map((b) => Math.round(b.length)),
    [66, 50, 84],
  );
  assert.deepEqual(
    bridges.map((b) => b.openings.length),
    [5, 1, 1],
  );
  assert.ok(Math.abs(ways[974890575][0][0] + 601.37) < 0.02);
});

test("东钱湖夏季日照按东、上、南坐标，从东北经南天转到西北", () => {
  const dawn = sunDirection(6),
    noon = sunDirection(11.75),
    dusk = sunDirection(18);
  for (const sun of [dawn, noon, dusk]) {
    assert.ok(Math.abs(Math.hypot(...sun) - 1) < 1e-6 && sun[1] > 0);
  }
  assert.ok(dawn[0] > 0.85 && dawn[2] < 0);
  assert.ok(noon[1] > 0.98 && noon[2] > 0);
  assert.ok(dusk[0] < -0.85 && dusk[2] < 0);
});

test("月波书楼由庭前接入长廊、曲桥，绕西侧回到前院", () => {
  walk(
    approach[0],
    library.world(-2, -36),
    ...eastPath.slice(0, 3),
    ...ways[1134677593].slice(0, 2),
    ...moonBridge,
    ...westPath.slice(0, -1).reverse(),
    library.world(-2, -36),
    approach[1],
  );
  walk(eastPath[0], ...eastPath.slice(1), gallery[0]);
  for (const [u, v] of [
    [-2, -22.6],
    [-9, 5],
    [12, 8],
    [16.98, -8.46],
    [31, -13.45],
  ]) {
    assert.ok(!canWalk(...library.world(u, v)), `不应进入室内、池塘或长凳 (${u}, ${v})`);
  }
});

test("西桥种植池和山门后树池阻挡通行，保留中央通道", () => {
  for (const site of [deckBed, prayerTree]) {
    assert.ok(!canWalk(...site.frame.world(site.u, site.v)));
  }
  assert.ok(canWalk(...pool.world(-19.7, deckBed.v)));
  assert.ok(canWalk(...prayerTree.frame.world(0, prayerTree.v)));
});

test("陶公堤沿堤心贯通三座拱桥，步道在所有转角处连续可走", () => {
  walk(causewayLine[0], ...causewayLine.slice(1));
  for (const { points } of gardenPaths) walk(points[0], ...points.slice(1));
  for (const b of bridges) {
    const x = b.a[0] + b.ux * b.center,
      z = b.a[1] + b.uz * b.center;
    assert.ok(Math.abs(surfaceHeight(x, z) - level - b.rise) < 1e-5);
    for (const end of [b.a, b.b]) assert.equal(surfaceHeight(...end), level);
    assert.equal(canWalk(x - b.uz * b.width, z + b.ux * b.width), false);
  }
});

test("从霞屿石坪可绕观音走过水榭，台阶止于水面前", () => {
  walk(
    stepPoint,
    pool.world(7, 41),
    pool.world(-19.7, 41),
    westPier,
    ...westWing,
    ...eastWing.map(([u, v]) => pool.world(u, v)),
  );
  const waterEdge = steps.v - steps.count * steps.tread;
  walk(stepPoint, pool.world(steps.u, waterEdge + 0.4));
  assert.ok(surfaceHeight(...pool.world(steps.u, waterEdge + 0.4)) < 0.3);
  assert.ok(!canWalk(...pool.world(steps.u, waterEdge - 0.1)));
  assert.ok(!canWalk(...statue) && !canSail(...statue));
  assert.ok(!canWalk(...pool.world(-12, 0)));
});

test("霞屿东西码头的轮廓与船体避让区一致", () => {
  for (const dock of docks)
    for (const { a, b } of dock) {
      assert.equal(canSail(...interpolate(a, b, 0.5)), false);
    }
  walk([85.49, -14.44], [96, -14.6], [104, -9]);
  walk([-117.23, -73.76], [-117.9, -61.6], [-109, -56]);
});

test("南岸四处登船点的出发方向避开堤岸、弯桥和泊位", () => {
  for (const { x, z, yaw, name } of [waypoints.sun, waypoints.beacon, waypoints.port, waypoints.inlet]) {
    const boat = launch(x, z, yaw);
    assert.ok(boat, name);
    for (let d = 0; d <= 60; d += 0.5) {
      assert.ok(canSail(boat.x - d * Math.sin(boat.yaw), boat.z - d * Math.cos(boat.yaw)), name);
    }
  }
});

test("孤树扎根坡顶，草坡可绕行至湖岸与坡脚公路", () => {
  const top = surfaceHeight(...groveTree);
  assert.ok(!canWalk(...groveTree) && !canSail(...groveTree));
  for (const p of hill) assert.ok(surfaceHeight(...p) < top);
  const { x, z } = waypoints.sun;
  walk([x, z], hillLanding, [groveTree[0] + 3, groveTree[1]], road[1]);
});

test("环湖绿道、跨湾桥和南岸栈道连通，桥下不允许通航", () => {
  assert.equal(Math.round(bridgeLength), 240);
  assert.ok(isWater(-1394, 3420));
  assert.ok(
    ways[1107873414].every((p) => bayBridge.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.001)),
  );
  assert.ok(surfaceHeight(...bayBridge[65]) > level + 2);
  for (const route of [cycleway, road, bayBridge, ...links]) walk(route[0], ...route.slice(1));
  const d = ways[974908336];
  const mid = (a: number, b: number) => interpolate(d[a], d[b], 0.5);
  walk(
    cycleway[21],
    links[4][1],
    mid(0, 23),
    mid(1, 22),
    mid(2, 21),
    mid(3, 16),
    inletView,
    mid(4, 15),
    mid(5, 14),
    mid(6, 13),
    mid(9, 12),
    mid(10, 11),
    cycleway[5],
  );
  walk(cycleway[18], links[3][1], mid(17, 20), mid(2, 21));
});

test("从帆船港东侧栈桥前往岸边，能穿过泊位区接上绿道", () => {
  const p = ways[974908335],
    mid = (i: number, j: number) => interpolate(p[i], p[j], 0.5);
  walk(
    mid(101, 108),
    mid(100, 109),
    mid(99, 110),
    portView,
    mid(97, 112),
    mid(96, 113),
    mid(95, 114),
    mid(94, 115),
    mid(93, 116),
    mid(92, 117),
    mid(91, 118),
    mid(90, 120),
    mid(89, 121),
    pierLink[1],
    pierLink[0],
  );
});

test("日月坡下行接入沿湖步道，帆船港和灯塔均阻挡游船", () => {
  const pier = ways[974908335];
  const arc = [
    [9, 76],
    [10, 75],
    [11, 74],
    [12, 72],
    [13, 69],
    [14, 64],
    [15, 63],
    [16, 61],
    [17, 60],
    [21, 59],
  ].map(([a, b]) => interpolate(pier[a], pier[b], 0.5));
  walk(
    atMarina(0, 0),
    ...slopePath,
    ...arc,
    [-1716.5, 3158],
    [-1656.8, 3215.5],
    [-1651, 3211],
    lighthouseView,
    interpolate(lighthouse, lighthouseView, 0.125),
  );
  walk(pierLink[0], pierLink[1]);
  assert.ok(surfaceHeight(...slope) > surfaceHeight(...slopePath[0]));
  assert.equal(canWalk(...lighthouse), false);
  assert.equal(canSail(...lighthouse), false);
  assert.equal(canSail(...lighthouseView), false);
  for (let i = 974908295; i <= 974908333; i++) assert.ok(!canSail(...ways[i][1]));
});

test("韩岭水街两岸、老街和三座桥相通，临水石阶止于河面前", () => {
  for (const side of [-1, 1]) {
    const riverPath = hanling.banks.slice(1, -1).map(([z]) => atVillage(hanling.onBank(side, z), z));
    walk(atVillage(hanling.onBank(side, 2), 2), ...riverPath);
  }
  walk(atVillage(-60, 2), atVillage(-60, 56), atVillage(hanling.street(136), 136));
  for (const { z, rise, center } of hanling.bridges) {
    walk(atVillage(hanling.street(z), z), atVillage(hanling.onBank(1, z), z));
    assert.equal(surfaceHeight(...atVillage(center, z)), hanling.quay + rise);
  }
  for (const { side, z } of hanling.landings) {
    const bank = hanling.shore(side, z);
    walk(atVillage(hanling.onBank(side, z), z), atVillage(bank - side * 1.3, z));
    assert.equal(canWalk(...atVillage(bank - side * 1.9, z)), false);
    assert.equal(canWalk(...atVillage(hanling.axis(z), z)), false);
  }
  const { x, z, posts } = hanling.gate;
  for (const u of posts) assert.equal(canWalk(...atVillage(x + u, z)), false);
  for (const side of [-1, 1]) assert.equal(canWalk(...atVillage(x + side * 10.5, z + 0.65)), false);
  assert.equal(canWalk(...atVillage(-41, 78)), false);
});

test("南湖可泛舟抵达韩岭，朝北持续划行仍会在岸线前停下", () => {
  const [x, z] = [-280, -36];
  // The museum peninsula now occupies the old straight line to the river.
  const [a, b] = atVillage(-36, -36);
  const boat = { x, z };
  for (const [u, v] of [
    [-320, 2830],
    [a, b],
  ]) {
    const dx = (u - boat.x) / 2000,
      dz = (v - boat.z) / 2000;
    for (let i = 0; i < 2000; i++) advance(boat, dx, dz, true);
  }
  assert.ok(Math.hypot(boat.x - a, boat.z - b) < 1e-6);
  assert.deepEqual(coast[0], coast.at(-1));
  for (let i = 1; i < coast.length; i++) {
    const [u, v] = coast[i - 1],
      [r, s] = coast[i];
    assert.equal(canSail((u + r) / 2, (v + s) / 2), false);
  }
  const north = { x: 0, z: -1500 };
  assert.ok(canSail(north.x, north.z));
  for (let i = 0; i < 2000; i++) advance(north, 0, -2, true);
  assert.ok(north.z < -2000 && canSail(north.x, north.z));
  assert.ok(!canSail(north.x, north.z - 2) && !isWater(north.x, north.z - 20));
});

test("同一条堤路上，键盘与摇杆全推的常速均为每秒 1.5 米", () => {
  const facing = waypoints.taogong;
  for (const mobile of [false, true]) {
    const pose = { ...facing };
    const motion = createMotion(mobile, advance, walkSpeed);
    const input = { turn: 0, right: 0, forward: 1, fast: false };
    for (let i = 0; i < 60; i++) motion.step(pose, input, false, 1 / 60);
    const { x, z } = pose;
    for (let i = 0; i < 600; i++) motion.step(pose, input, false, 1 / 60);
    assert.ok(Math.abs(Math.hypot(pose.x - x, pose.z - z) - 15) < 0.01);
  }
});

test("南岸绿道从跨湾桥连到老街，主码头、支桥和两个桥面可步行", () => {
  assert.deepEqual(greenway[0], ways[1107873418][0]);
  assert.deepEqual(greenway.at(-1), ringRoad[0]);
  const length = greenway
    .slice(1)
    .reduce((d, [x, z], i) => d + Math.hypot(x - greenway[i][0], z - greenway[i][1]), 0);
  assert.ok(Math.abs(length - 1011.78) < 0.02);
  walk(greenway[0], ...greenway.slice(1), ...ringRoad.slice(1, 5), atVillage(-60, 20));
  for (const [first, ...rest] of pierLinks) walk(first, ...rest);
  walk(
    pierLinks[0][0],
    ...pierLinks[0].slice(1),
    wharfView,
    [-498.9, 3207.16],
    [-501.3, 3205.8],
    [-500.5, 3204.1],
    [-495.4, 3202.3],
    [-499.55, 3191.6],
    [-504.74, 3188.38],
    boarding,
  );
  walk(pierLinks[3][0], ...pierLinks[3].slice(1), [-339, 3062], [-342, 3063.4], [-344, 3062], [-354, 3054.4]);
  for (const [start, ...rest] of [
    ...crossings,
    ways[985839345],
    ways[985839346],
    ways[985839348],
    ways[985839349],
  ])
    walk(start, ...rest);
  for (const [x, z] of [...wharf, ...jetty, [-494.77, 3170.51]]) assert.equal(canSail(x, z), false);
});
test("从老街过河能穿过美术馆中廊看湖，玻璃幕墙、临水护栏止步", () => {
  assert.deepEqual(museumCenter, [-215.79, 2856.96]);
  walk(
    atVillage(-60, 20),
    ringRoad[4],
    ...ways[985839348].slice().reverse(),
    ...ways[985839350].slice().reverse(),
    museum.world(-6.3, 37),
    belvedere,
  );
  walk(galleryView, museum.world(-6.3, 37), belvedere);
  walk(atVillage(16, 6), ...ways[985839347], atVillage(-15, 3));
  for (const u of [-18, 9]) assert.ok(!canWalk(...museum.world(u, 0)));
  assert.ok(!canWalk(...museum.world(-6.3, -32)));
  assert.ok(!canSail(...museumCenter));
});

test("前庭与车道互不占用，树池、灯柱和桥栏不能穿越", () => {
  const lanes = ringRoad.slice(1).map((p, i) => segment(ringRoad[i], p));
  for (const { a, b, length } of perimeter(museumCourt)) {
    for (let d = 0; d < length; d += 0.25) {
      const [x, z] = museum.world(...interpolate(a, b, d / length));
      assert.ok(lanes.every((s) => distance2(s, x, z) > (roadWidth / 2) ** 2));
    }
  }
  for (const p of [...pines, ...bollards]) assert.ok(!canWalk(...museum.world(...p)));
  for (const { a, b } of parapets)
    for (let i = 0; i <= 20; i++) assert.ok(!canWalk(...interpolate(a, b, i / 20)));
});
