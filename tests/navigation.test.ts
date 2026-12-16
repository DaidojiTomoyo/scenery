import assert from "node:assert/strict";
import test from "node:test";
import { baochu, foot, lookout, summitY } from "@/scenes/west-lake/baoshi/ridge";
import { brokenBridge, startZ, stoneTowers, suBridges, trails } from "@/scenes/west-lake/config/geography";
import {
  homeId,
  mapLabels,
  placeName,
  region,
  waypointFromName,
  waypointOrder,
  waypoints,
} from "@/scenes/west-lake/config/waypoints";
import { gate, library, rails, stele } from "@/scenes/west-lake/pinghu/court";
import { banks, quX, quZ } from "@/scenes/west-lake/quyuan/layout";
import { steleZ } from "@/scenes/west-lake/sudi/layout";
import { canSail, canWalk, land, launch, surfaceHeight } from "@/scenes/west-lake/walk";

type Point = readonly [number, number];

// Sample the whole route, including each turn and both ends of every crossing.
function walk(...points: Point[]) {
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1];
    const dx = points[i][0] - x,
      dz = points[i][1] - z;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let j = 0; j <= steps; j++) {
      const a = x + dx * (j / steps),
        b = z + dz * (j / steps);
      if (!canWalk(a, b)) assert.fail(`Blocked path at (${a}, ${b})`);
      if (canSail(a, b)) assert.fail(`Boat can cross path at (${a}, ${b})`);
    }
  }
}

test("景点名称、菜单、地图和当前位置都解析到相同的 ID", () => {
  assert.equal(homeId, "sudi");
  assert.equal(waypointFromName(null), homeId);
  assert.equal(waypointFromName("未知景点"), homeId);
  assert.equal(waypointFromName("曲院风荷"), "quyuan");
  assert.equal(waypointFromName("听荷轩"), "lotusHall");
  assert.equal(waypointFromName("荷香长廊"), "lotusGallery");
  assert.equal(waypointOrder.length, 18);
  assert.deepEqual(new Set(waypointOrder), new Set(Object.keys(waypoints)));
  const labels = mapLabels.map(([id]) => id);
  assert.equal(labels.length, 11);
  assert.equal(new Set(labels).size, labels.length);
  for (const id of labels) assert.ok(waypointOrder.includes(id));
  for (const id of waypointOrder) {
    const { x, z, name } = waypoints[id];
    assert.equal(waypointFromName(name), id);
    assert.equal(region(x, z), id);
    assert.equal(placeName(id), name);
  }
  assert.equal(placeName(region(1050, -1300)), "白堤");
  assert.equal(placeName(region(620, 340)), "小瀛洲");
  assert.equal(placeName(region(485, -1420)), "孤山");
});

test("所有观景点可步行、泛舟并就近上岸，石塔禁止通航", () => {
  for (const { name, x, z, yaw } of Object.values(waypoints)) {
    assert.ok(canWalk(x, z) && !canSail(x, z), name);
    const boat = launch(x, z, yaw);
    assert.ok(boat && canSail(boat.x, boat.z) && !canWalk(boat.x, boat.z), name);
    const [a, b] = land(boat.x, boat.z);
    assert.ok(canWalk(a, b) && !canSail(a, b), name);
    assert.ok(Math.hypot(a - boat.x, b - boat.z) < 25, name);
  }
  for (const tower of stoneTowers) assert.equal(canSail(...tower), false);
});

test("地图上的所有步道均可通行，苏堤从石碑两侧贯通", () => {
  for (const trail of trails) walk(...trail.points);
  for (const x of [-1.5, 1.5]) walk([x, -1420], [x, 1340]);
  assert.equal(canWalk(0, startZ - steleZ), false);
});

test("苏堤六桥和断桥的两头与路面齐平，桥顶不能走出栏杆", () => {
  function crossing(x: number, z: number, dx: number, dz: number) {
    const start: Point = [x - dx, z - dz],
      end: Point = [x + dx, z + dz];
    walk(start, end);
    assert.equal(surfaceHeight(...start), 0.65);
    assert.equal(surfaceHeight(x, z), 3.3);
    assert.equal(surfaceHeight(...end), 0.65);
  }
  assert.equal(suBridges.length, 6);
  for (const z of suBridges) {
    crossing(0, z, 0, 15);
    assert.equal(canWalk(2.2, z), false);
  }
  const [x, z] = brokenBridge;
  crossing(x, z, 15, 0);
  assert.equal(canWalk(x, z + 2.2), false);
});

test("曲院风荷从栈桥接入，经过水榭和长廊后绕回起点", () => {
  const p = (x: number, z: number): Point => [quX + x, quZ + z];
  walk([-427, -1130], p(-7, 39), p(0, 39), p(0, 27));
  walk(p(0, 27), p(0, 0), p(-22, 0), p(15, 0), p(15, 11), p(22, 11), p(22, 27), p(0, 27));
  walk(p(22, 27), p(22, 39), p(0, 39));
  assert.equal(surfaceHeight(...p(0, 7)), 0.65);
  assert.equal(surfaceHeight(...p(0, 14)), 1.31);
  assert.equal(surfaceHeight(...p(0, 21)), 0.65);
  for (const obstacle of [p(0, -4), p(5, 2), p(1, 14), p(22.9, 19)])
    assert.equal(canWalk(...obstacle), false);
  for (const [x, z] of banks) assert.equal(canSail(...p(x, z)), false);
});

test("宝石山台阶连通湖岸与山顶，登山途中不能穿过塔身", () => {
  const [x, z] = foot;
  walk([x, z + 3], foot, [x, baochu[1]], lookout);
  assert.equal(canWalk(...baochu), false);
  assert.equal(surfaceHeight(...foot), 0.65);
  assert.equal(surfaceHeight(...lookout), summitY);
  for (let y = z; y > baochu[1]; y--) {
    const rise = surfaceHeight(x, y - 1) - surfaceHeight(x, y);
    assert.ok(rise >= 0 && rise < 0.4, `Unexpected stair rise at z=${y}`);
  }
});

test("平湖秋月三条过桥路线连通，楼阁、石碑与护栏阻挡行走", () => {
  walk([639, -1192], gate, [639, -1160], [647.4, -1160], [647.4, -1145], [650, -1145]);
  walk([639, -1179], [653.6, -1179], [653.6, -1160], [650, -1145]);
  walk(
    [639, -1179],
    [624.45, -1179],
    [624.45, -1173],
    [623, -1173],
    [623, -1167],
    [624.45, -1167],
    [624.45, -1160],
  );
  assert.equal(canWalk(...library), false);
  assert.equal(canWalk(...stele), false);
  for (const [l, r, n, s] of rails) assert.equal(canWalk((l + r) / 2, (n + s) / 2), false);
});
