import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { villageWorld, type Point } from "@/scenes/dongqian/config/layout";
import { coast, islets, isWater } from "@/scenes/dongqian/terrain/coast";
import { hillLaunch } from "@/scenes/dongqian/config/riyue";
import { grid, readGrid } from "@/scenes/dongqian/terrain/grid";
import { greenway, streetDeck, museumLaunch } from "@/scenes/dongqian/hanling/approach";
import { cycleway, pathWidth } from "@/scenes/dongqian/config/harbour";
import { level, offset, segment } from "@/scenes/dongqian/config/survey";

test("南岸绿道铺面不被高程网格覆盖", () => {
  const data = readGrid(Uint8Array.from(readFileSync("public/dongqian/terrain.bin")).buffer);
  const { dx, dz, width, depth } = grid;
  for (const { points, width: metres } of [
    { points: cycleway, width: pathWidth },
    { points: greenway, width: pathWidth },
    streetDeck,
  ])
    for (let i = 1; i < points.length; i++) {
      const s = segment(points[i - 1], points[i]);
      for (let j = 0; j <= s.length; j++) {
        const [x, z] = offset(s.a, s.b, j / s.length);
        for (const side of [-metres / 2, 0, metres / 2]) {
          // Check all four grid vertices, so either triangle diagonal is safe.
          const col = Math.floor((x - s.uz * side) / dx + (width - 1) / 2);
          const row = Math.floor((z + s.ux * side) / dz + (depth - 1) / 2);
          const origin = row * width + col;
          for (const k of [0, 1, width, width + 1]) assert.ok(data[origin + k] / 10 < level);
        }
      }
    }
});

test("东钱湖原始高程格网保持北向、湖面基准和跨图块的采样位置", () => {
  const bytes = readFileSync("public/dongqian/terrain.bin");
  const field = readGrid(Uint8Array.from(bytes).buffer);
  assert.throws(() => readGrid(new ArrayBuffer(513 * 513)));
  // Control elevations are the original N29 E121 GeoTIFF values, in metres.
  // The last two rows lie across the boundary between block rows 0 and 1.
  for (const [col, row, elevation] of [
    [2330, 809, 84.84537],
    [2432, 864, 84.70898],
    [2367, 748, 43.23748],
    [2390, 1039, 42.6433],
    [2540, 1089, 156.1945],
  ]) {
    const i = col - 2390 + (grid.width - 1) / 2;
    const j = row - 839 + (grid.depth - 1) / 2;
    assert.ok(Math.abs(field[j * grid.width + i] / 10 + 1.5 - elevation) <= 0.05);
  }
  // A sample within one cell diagonal of a shoreline must be submerged.
  for (let i = 0; i < field.length; i++) {
    const x = ((i % grid.width) - (grid.width - 1) / 2) * grid.dx;
    const z = (Math.floor(i / grid.width) - (grid.depth - 1) / 2) * grid.dz;
    if (Math.abs(x) < 3500 && Math.abs(z) < 3600 && isWater(x, z)) assert.equal(field[i], 0);
  }
});

test("外围六座小岛和岸线形成闭合陆地，狭窄航道保留船身宽度", () => {
  assert.equal(islets.length, 6);
  for (const ring of [coast, ...islets]) {
    assert.deepEqual(ring[0], ring.at(-1));
    let cross = 0;
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = ring[i - 1],
        [c, d] = ring[i];
      assert.ok(a !== c || b !== d);
      cross += a * d - b * c;
      assert.equal(isWater((a + c) / 2, (b + d) / 2, 7), false);
    }
    assert.equal(cross > 0, ring === coast);
  }
  for (const p of [
    [-2540, -2194],
    [-2397, -1929],
    [-1745, -1492],
    [903, -366],
    [-1989, -185],
    [-10, 2540],
  ] as Point[])
    assert.equal(isWater(...p), false);
  assert.ok(isWater(0, -3100) === false);
  assert.ok(isWater(-2020, -3320, 7));
  assert.ok(isWater(0, 2200, 7));
});

test("陶公堤两头落在陆地，韩岭码头和日月坡码头都能驶入开阔水面", () => {
  assert.ok(!isWater(-1092, -574) && !isWater(270, 177));
  for (let d = 20; d < 800; d += 2) {
    assert.ok(isWater(...villageWorld(-36, -d - 16), 7));
    assert.ok(isWater(museumLaunch[0], museumLaunch[1] + 20 - d, 7));
    assert.ok(isWater(hillLaunch[0], hillLaunch[1] + 15 - d, 7));
  }
  for (let u = -87; u <= 51; u += 2)
    for (let v = 0.5; v <= 155; v += 2) assert.ok(isWater(...villageWorld(u, v)));
});
