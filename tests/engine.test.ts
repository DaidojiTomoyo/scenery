import assert from "node:assert/strict";
import test from "node:test";
import { createLookDamper } from "@/engine/controls/input";
import { adaptiveResolution } from "@/engine/performance/resolution";
import { createMotion } from "@/engine/physics/motion";
import { brokenBridge, suBridges } from "@/scenes/west-lake/config/geography";
import { advance, canWalk } from "@/scenes/west-lake/walk";
import { assetUrl } from "@/shared/assets";

test("移动速度与朝向一致，斜走不加速，停止输入后可清除惯性", () => {
  const pose = { x: 0, z: 0, yaw: Math.PI / 2, pitch: 0 };
  const motion = createMotion(false, (p, dx, dz) => {
    p.x += dx;
    p.z += dz;
  });
  const input = { turn: 0, forward: 1, right: 0, fast: false };
  function move(sailing = false) {
    for (let i = 0; i < 60; i++) motion.step(pose, input, sailing, 1 / 60);
    return motion.speed;
  }
  const forward = move();
  assert.ok(pose.x < -2.5 && Math.abs(pose.z) < 1e-6);
  motion.stop();
  assert.equal(motion.moving, false);
  input.right = 1;
  assert.ok(Math.abs(move() - forward) < 1e-6);
  assert.ok(move(true) > forward);
});

test("从两条堤的边缘进入窄桥时保持在桥面上，禁止船进入", () => {
  const [bx, bz] = brokenBridge;
  const cases = [
    [2.14, suBridges[0] - 15.1, 0.05, 0.2],
    [bx + 15.1, bz - 2.14, -0.2, -0.05],
  ];
  for (const [x, z, dx, dz] of cases) {
    const walker = { x, z };
    advance(walker, dx, dz, false);
    assert.ok(canWalk(walker.x, walker.z));
    assert.ok(walker.x !== x && walker.z !== z);
    const boat = { x, z };
    advance(boat, dx, dz, true);
    assert.deepEqual(boat, { x, z });
  }
});

test("连续掉帧逐档降分辨率，短暂卡顿和菜单暂停不触发降档", () => {
  const resolution = adaptiveResolution();
  function frames(count: number, interval: number) {
    for (let i = 0; i < count; i++) resolution.sample(interval);
    return resolution.scale;
  }
  frames(39, 32);
  frames(1, 500);
  frames(39, 32);
  assert.equal(frames(1, 0), 1);
  assert.equal(frames(40, 32), 0.85);
  assert.equal(frames(80, 32), 0.72);
  assert.equal(frames(239, 16), 0.72);
  assert.equal(frames(1, 16), 0.85);
  assert.equal(frames(240, 16), 1);
});

test("视角拖拽与滚轮缩放平滑收敛，俯仰受限且重置立即清空余量", () => {
  const damper = createLookDamper(1);
  const look = { yaw: 0, pitch: 0 };
  let updates = 0;
  const camera = {
    zoom: 1,
    updateProjectionMatrix() {
      updates += 1;
    },
  };
  damper.nudge(0.6, 2.5);
  damper.zoomBy(1.5);
  assert.equal(damper.settling(camera.zoom), true);
  damper.step(look, camera, 1 / 60);
  assert.ok(look.yaw > 0 && look.yaw < 0.6);
  assert.ok(look.pitch > 0 && look.pitch <= 1.36);
  assert.ok(camera.zoom > 1 && camera.zoom < 1.5);
  for (let i = 0; i < 80; i++) damper.step(look, camera, 1 / 60);
  assert.ok(Math.abs(look.yaw - 0.6) < 1e-4);
  assert.ok(Math.abs(look.pitch - 1.36) < 1e-4);
  assert.ok(Math.abs(camera.zoom - 1.5) < 1e-3);
  assert.ok(updates > 0);
  // Pulling back down from pitch ceiling reacts immediately without dead zone.
  damper.nudge(0, -0.2);
  damper.step(look, camera, 1 / 60);
  assert.ok(look.pitch < 1.36);
  damper.clear(1);
  assert.equal(damper.settling(1), false);
});

test("静态资产地址默认回退本地路径，配置 R2 域名时规范拼接", () => {
  assert.equal(assetUrl("/lake/santan.glb", ""), "/lake/santan.glb");
  assert.equal(assetUrl("dongqian/terrain.bin", ""), "/dongqian/terrain.bin");
  assert.equal(
    assetUrl("/summer-palace/foxian-ge.glb", "https://assets.example.com/"),
    "https://assets.example.com/summer-palace/foxian-ge.glb",
  );
  assert.equal(assetUrl("lake", " https://assets.example.com/// "), "https://assets.example.com/lake");
});
