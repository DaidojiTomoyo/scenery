import * as T from "three";
import { Joinery, lift, point as p } from "@/models/joinery";
import { randomSource } from "@/shared/random";
import { Facades } from "./facades";
import { frontage, gable, type Front } from "./frontage";
import { gate, quay, onBank, shore, street } from "./layout";
import { entrance } from "./entrance";
import { Lanterns } from "./lanterns";
import { cafeWindow, corner, postCards, shopLight, type StreetCorner } from "./market";

const tile = 0x41403c,
  ridge = 0x565650,
  oak = 0x593220,
  brass = 0xc09755;
const grey = 0x928774,
  brick = 0x756457;
function planter(m: Joinery, center: T.Vector3, rand: () => number) {
  m.turn(
    center,
    10,
    rand() > 0.6 ? 0x99502c : 0x474944,
    [0, 0.19],
    [0.32, 0.26],
    [0.35, 0.275],
    [0.39, 0.275],
  );
  const base = lift(center, 0.35);
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4,
      h = 0.15 + i * 0.018;
    const spread = 0.4 - i * 0.006;
    const u = Math.cos(a),
      v = Math.sin(a);
    const bend = base.clone().add(p(u * spread * 0.56, h + 0.12, v * spread * 0.56));
    const tip = base.clone().add(p(u * spread, h, v * spread));
    const wing = p(-v * 0.072, 0, u * 0.072);
    m.face(base, bend.clone().add(wing), tip, bend.clone().sub(wing), rand() > 0.5 ? 0x71903c : 0x3c622f);
  }
}

type Local = (across: number, height: number, projection?: number) => T.Vector3;

// Bamboo steamers and glazed jars on the counters of the rice-cake stalls.
function stall(m: Joinery, local: Local, x: number, baked: boolean) {
  const at = (dx: number, h: number, d: number) => local(x + dx, h, d);
  const bamboo = 0xcb9552;
  const cloth = baked ? 0x763116 : 0x284453;
  for (const end of [-1, 1]) {
    for (const d of [0.21, 0.77]) m.beam(at(end * 0.97, 0, d), at(end * 0.97, 0.85, d), 0.1, oak);
    m.beam(at(end * 1.19, 2.02, 0.23), at(end * 1.19, 2.37, 1.17), 0.052, oak);
  }
  for (const d of [0.32, 0.55, 0.78]) m.beam(at(-1.12, 0.8, d), at(1.12, 0.8, d), 0.222, 0x965930);
  for (const h of [0.36, 0.52, 0.68]) m.beam(at(-1, h, 0.72), at(1, h, 0.72), 0.152, 0x77472d);

  // A scalloped fabric blind hangs clear of the doors and of the camera.
  for (let i = 0; i < 7; i++) {
    const a = i * 0.36 - 1.26,
      b = a + 0.354;
    const d = 1.19 + 0.03 * Math.sin(3 * i);
    const h = 2.34 + 0.012 * Math.cos(i * 4);
    m.face(at(a, 2.76, 0.25), at(b, 2.76, 0.25), at(b, h, d), at(a, h, d), cloth);
    m.face(at(a, h, d), at(b, h, d), at(b, h - 0.29, d + 0.03), at(a, h - 0.29, d + 0.03), cloth);
    m.beam(at(a, h - 0.243, d + 0.027), at(b, h - 0.243, d + 0.027), 0.022, 0xe9cf9e);
  }
  for (const [k, u] of [-0.73, -0.12, 0.58].entries()) {
    if (baked) {
      const n = [3, 2, 4][k];
      for (let i = 0; i < n; i++) {
        const base = at(u, 0.91 + i * 0.115, 0.52);
        m.turn(base, 12, bamboo, [0, 0.24], [0.017, 0.252], [0.1, 0.254], [0.115, 0.25]);
        m.turn(base, 12, 0x915932, [0.016, 0.256], [0.028, 0.256]);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const cake = at(u + 0.146 * Math.cos(a), 0.91 + n * 0.115, 0.52 + 0.146 * Math.sin(a));
        m.turn(cake, 6, 0xf1d7a7, [0, 0.055], [0.042, 0.067], [0.078, 0.044]);
      }
    } else {
      const jar = at(u, 0.91, 0.48);
      m.turn(
        jar,
        12,
        k === 1 ? 0x477061 : 0x573328,
        [0, 0.125],
        [0.27, 0.213],
        [0.34, 0.174],
        [0.388, 0.105],
        [0.43, 0.12],
      );
      m.turn(jar, 10, 0xb42d18, [0.377, 0.165], [0.432, 0.132], [0.45, 0.094]);
    }
  }
}

// Recess the doors and screens behind solid jambs. Short shop signs face the
// lane. The perpendicular cloth banners can also be read from either approach.
function shop(
  m: Joinery,
  lit: Joinery,
  walls: Facades,
  local: Local,
  width: number,
  eaves: number,
  id: number,
  rand: () => number,
  lamps: Lanterns,
  sconces: T.Vector3[],
) {
  const rail = (x0: number, x1: number, y: number, d: number, w: number, color: number) =>
    m.beam(local(x0, y, d), local(x1, y, d), w, color);
  const tint = [0x6e3824, 0x743822, 0x502f21, 0x62361d, 0x522515][id % 5];
  const half = width / 2;
  const postcards = id === 3;
  const screens = [0, 3, 4, 8, 11, 13, 17].includes(id);
  walls.wall(local(-half, 0), local(half, 0), eaves);
  rail(-half, half, 0.16, 0, 0.31, grey);
  rail(-half, half, 3.05, 0.05, 0.19, tint);
  rail(-half, half, eaves - 0.08, 0.045, 0.17, oak);
  const bays = width > 8.1 ? 5 : 3;
  const size = (width - 0.54) / bays;
  const balcony = eaves > 5.8 && id % 3 === 0;
  for (let k = 0; k <= bays; k++) {
    const x = (k - bays / 2) * size;
    m.beam(local(x, 0.11, 0.11), local(x, 3.22, 0.11), 0.15, tint);
    m.beam(local(x, 2.49, 0.12), local(x, 2.93, 0.77), 0.087, tint);
    if (k === bays) break;
    const left = x + 0.06,
      right = x + size - 0.06;
    const door = k === (bays - 1) / 2;
    const floor = door ? 0.12 : 0.37;
    const display = [3, 4, 8, 11, 13].includes(id);
    if (display)
      walls.panel(
        local(left, floor, 0.04),
        local(right, floor, 0.04),
        2.27 - floor,
        door ? 9 : id === 8 ? 48 + (k % 2) : 54,
        0.93,
      );
    else walls.door(local(left, floor, 0.04), local(right, floor, 0.04), 2.27 - floor);
    walls.window(local(left, 2.28, 0.068), local(right, 2.28, 0.068), 0.42, id + 1);
    const sill = door ? 0.96 : 0.82;
    if (!display) walls.window(local(left, sill, 0.07), local(right, sill, 0.07), 2.24 - sill, id + k);
    for (const h of [display ? floor : sill, 2.26, 2.72]) rail(left, right, h, 0.105, 0.08, tint);
    const middle = (left + right) * 0.5;
    m.beam(local(middle, floor, 0.1), local(middle, 2.26, 0.1), 0.076, tint);
    if (door) {
      for (const s of [-1, 1])
        m.turn(local(middle + s * 0.075, 0.85, 0.17), 8, brass, [0, 0.037], [0.07, 0.037]);
      rail(left - 0.09, right + 0.09, 0.078, 0.28, 0.16, grey);
    }
    if (eaves < 5) continue;
    const top = eaves - 0.49;
    const h = top - 4.06;
    walls.window(local(left + 0.1, 4.06, 0.045), local(right - 0.1, 4.06, 0.045), h, id + 3);
    for (const x of [left + 0.1, (left + right) / 2, right - 0.1])
      m.beam(local(x, 4.05, 0.094), local(x, top, 0.094), 0.085, tint);
    for (const y of [4.06, top]) rail(left, right, y, 0.084, 0.085, tint);
    if (screens) {
      walls.door(local(left, 3.32, 0.056), local(right, 3.32, 0.056), 0.7);
      if ((id + k) % 3 !== 1) {
        const bottom = top - (0.42 + ((k + id) % 4) * 0.29);
        walls.panel(local(left, bottom, 0.2), local(right, bottom, 0.2), top - bottom, 55, 0.02);
        m.pole(local(left, bottom, 0.2), local(right, bottom, 0.2), 0.069, 0x96633b, 7);
      } else {
        // Paired casements open out under the deep street eave.
        for (const dir of [-1, 1]) {
          const pivot = dir < 0 ? left + 0.1 : right - 0.1;
          const end = pivot - dir * (size - 0.32) * 0.37;
          const depth = 0.13 + (size - 0.32) * 0.33;
          const a = local(pivot, 4.06, 0.13),
            b = local(end, 4.06, depth);
          walls.window(a, b, h, 1);
          walls.window(b, a, h, 1);
          m.beam(b, lift(b, h), 0.064, tint);
          for (const y of [0, h]) m.beam(lift(a, y), lift(b, y), 0.056, tint);
        }
      }
    }
    if (balcony) {
      m.beam(local(x, 3.35, 0.59), local(x, eaves - 0.18, 0.59), 0.105, tint);
      for (let i = 1; i <= 5; i++) {
        const post = x + (i * size) / 6;
        m.beam(local(post, 3.55, 0.59), local(post, 4.13, 0.59), 0.043, tint);
      }
    }
  }
  if (balcony) {
    for (const y of [3.55, 4.13]) rail(-half, half, y, 0.59, 0.089, tint);
    m.face(local(-half, 3.45), local(half, 3.45), local(half, 3.45, 0.7), local(-half, 3.45, 0.7), oak);
  }
  // Lower roof, exposed rafter ends and a narrow shadow under the fascia.
  m.face(
    local(-half, 3.34),
    local(-half, 3.035, 1.03),
    local(half, 3.035, 1.03),
    local(half, 3.34),
    tile,
    0,
    "tile",
  );
  rail(-half, half, 2.964, 0.92, 0.128, tint);
  rail(-half, half, 3.047, 1.02, 0.072, ridge);
  for (let dx = -half + 0.08; dx < half; dx += 0.26)
    m.beam(local(dx, 2.95, 0.72), local(dx, 3.01, 1.04), 0.063, oak);
  const heading = Math.min(1.05, size * 0.53);
  walls.sign(local(-heading, 2.33, 0.24), local(heading, 2.33, 0.24), 0.51, id);
  for (const y of [2.32, 2.84]) rail(-heading, heading, y, 0.228, 0.043, oak);
  for (const side of [-1, 1]) {
    const pos = side * (heading + 0.41);
    if (screens || id % 3 === 1) sconces.push(shopLight(lit, local, side * (half - 0.25)));
    else lamps.hang(m, local(pos, 2.41, 0.79), id % 4 !== 0);
  }
  if (id % 3 !== 1 && id < 16) {
    const silkX = half - 0.43;
    m.beam(local(silkX, 3.32), local(silkX, 3.32, 1.76), 0.07, oak);
    m.beam(local(silkX, 3.65), local(silkX, 3.32, 1.38), 0.043, oak);
    walls.banner(local(silkX, 2.13, 1.1), local(silkX, 2.13, 1.66), 1.18, id);
    walls.banner(local(silkX, 2.13, 1.66), local(silkX, 2.13, 1.1), 1.18, id);
  }
  const kind = id % 16;
  if (postcards) postCards(m, walls, local, -half + 0.95);
  else if ([0, 1, 2, 5, 6, 7, 10, 14].includes(kind)) {
    stall(m, local, -half + 1.39, [0, 1, 2, 5, 10, 14].includes(kind));
  } else if (id % 2) {
    const a = -half + 0.54,
      b = -0.77;
    for (const at of [a + 0.09, b - 0.09]) {
      m.beam(local(at, 0, 0.6), local(at, 0.39, 0.6), 0.117, oak);
    }
    for (const d of [0.51, 0.66]) rail(a, b, 0.39, d, 0.142, 0x915834);
  } else planter(m, local(-half + 0.59, 0, 0.49), rand);
  planter(m, local(half - 0.65, 0, 0.51), rand);
}

export function houses(night: { value: number }) {
  const rand = randomSource(421);
  const walls = new Facades();
  const lamps = new Lanterns();
  const sconces: T.Vector3[] = [];
  // Bake the lighting on the entrance pillars without extra shadow maps.
  const m = new Joinery(night, (point, color) => {
    if (color === 0xf2dfb0) return 2.2;
    if (color === 0xdcd7cb || color === 0xada99c) return 0.56;
    if (Math.abs(point.z - gate.z) > 1.6 || Math.abs(point.x - gate.x) > 6.4) return 0;
    const z = Math.abs(point.z - gate.z);
    const y = point.y - quay;
    if (y > 5.45)
      return (color === 0x847e70 ? 0.06 : 0.18) * (0.29 + 2 * Math.min(z, 0.82)) * (y > 8.66 ? 0.45 : 1);
    return (color === 0xa09c8e ? 0.12 : 0.04) * (0.8 + z);
  });
  const detail = new Joinery();
  let shopNumber = 0;

  function house(
    west: number,
    east: number,
    north: number,
    south: number,
    id: number,
    fronts: number[],
    baseline: (z: number) => number = () => 0,
    masonry = false,
    profile?: Front,
    landmark?: StreetCorner,
  ) {
    // One straight facade per lot. Its ends step with the stream bank.
    const x0 = baseline(north);
    const lean = (baseline(south) - x0) / (south - north);
    const place = (x: number, y: number, z: number) => p(x + x0 + (z - north) * lean, y, z);
    const width = south - north,
      midX = (west + east) * 0.5,
      midZ = (north + south) * 0.5;
    const low = profile === "lime" || (profile === "court" && id % 3 !== 0) || (!profile && id % 7 === 5);
    const base = landmark === "cafe" ? 4.14 : profile === "books" ? 4.05 : low && !landmark ? 3.55 : 5.64;
    const eaves = base + rand() * 0.76;
    const across = profile === "books" || profile === "lime" || (profile === "court" && id % 2 === 0);
    const peak = eaves + (east - west) * (0.168 + rand() * 0.061);
    const tiles = rand() > 0.5 ? tile : 0x373639;
    const gutter = 0.86;
    for (const s of [-1, 1]) {
      const x = s > 0 ? east : west;
      const local: Local = (t, y, d = 0) => place(x + s * d, quay + y, midZ - s * t);
      if (profile && fronts.includes(s)) {
        frontage(m, detail, walls, local, width, eaves, profile, sconces);
      } else if (fronts.includes(s)) {
        if (landmark === "cafe") sconces.push(cafeWindow(m, detail, walls, local, width, eaves));
        else shop(detail, m, walls, local, width, eaves, shopNumber, rand, lamps, sconces);
        shopNumber++;
      } else {
        walls.wall(local(-width / 2, 0), local(width / 2, 0), eaves, masonry);
        if (masonry) {
          for (const h of eaves > 5 ? [0.97, 3.98] : [0.97]) {
            for (let x = -width / 2 + 1.4; x < width / 2 - 0.7; x += 2.14) {
              walls.window(local(x - 0.56, h, 0.06), local(x + 0.56, h, 0.06), 1.23, id + 3);
              m.beam(local(x - 0.68, h, 0.1), local(x + 0.68, h, 0.1), 0.09, grey);
            }
          }
          m.beam(local(-width / 2, 0.23), local(width / 2, 0.23), 0.44, grey);
        }
      }
      if (across) {
        gable(m, local, width * 0.5, east - west, eaves, peak, s > 0, masonry);
      } else {
        // Rolled tiles change pitch near the drip edge.
        const ridgeAt = (z: number) => place(midX, quay + peak, z);
        const bend = (z: number) => place(x, quay + eaves, z);
        const edge = (z: number) => place(x + s * gutter, quay + eaves - 0.18, z);
        const a = north - 0.16,
          b = south + 0.16;
        m.face(ridgeAt(a), bend(a), bend(b), ridgeAt(b), tiles, 0, "tile");
        m.face(bend(a), edge(a), edge(b), bend(b), tiles, 0, "tile");
        m.beam(edge(a), edge(b), 0.135, tiles);
        if (s > 0) m.beam(ridgeAt(a), ridgeAt(b), 0.23, ridge);
      }
      const z = s > 0 ? south : north;
      const side = (u: number, y: number, d = 0) => place(midX + s * u, quay + y, z + s * d);
      const w = (east - west) / 2;
      if (landmark && s < 0) {
        corner(m, detail, walls, side, w, eaves, peak, landmark);
        continue;
      }
      walls.wall(side(-w, 0), side(w, 0), eaves, masonry);
      m.beam(side(-w, 0.19), side(w, 0.19), 0.37, brick);
      if (id % 4 || s > 0) {
        for (const h of eaves > 5 ? [1.18, 4.1] : [1.18]) {
          for (const at of [-w * 0.45, w * 0.45]) {
            walls.window(side(at - 0.47, h, 0.03), side(at + 0.47, h, 0.03), 1.03, id);
            m.beam(side(at - 0.55, h, 0.084), side(at + 0.55, h, 0.084), 0.115, grey);
          }
        }
      }
      if (across) {
        m.beam(side(-w, eaves + 0.09), side(w, eaves + 0.09), 0.295, tiles);
        continue;
      }
      const wall = (u: number, y: number) => side(u, y, 0.035);
      const start = wall(-w, eaves);
      m.face(start, wall(w, eaves), wall(0, peak), start, 0xc4baa9, 0, "stone");
      for (const dir of [-1, 1]) {
        m.beam(side(0, peak + 0.03, 0.16), side(w * dir, eaves + 0.04, 0.16), 0.155, ridge);
        m.beam(
          side(w * dir, eaves + 0.04, 0.16),
          side((w + gutter) * dir, eaves - 0.15, 0.16),
          0.155,
          ridge,
        );
        if (id % 5 === 1 && fronts.length) {
          // Raised gable shoulders of a stepped fire wall.
          for (let i = 0; i < 3; i++) {
            const height = peak + 0.41 - (i * (peak - eaves)) / 3;
            const a = (dir * w * i) / 3,
              b = (dir * w * (i + 1)) / 3;
            const top = (u: number) => side(u, height, 0.18);
            m.face(
              top(a),
              top(b),
              side(b, eaves - 0.1, 0.18),
              side(a, eaves - 0.1, 0.18),
              0xded4bf,
              0,
              "stone",
            );
            m.beam(top(a), top(b + dir * 0.17), 0.164, tile);
          }
        }
      }
    }
  }

  entrance(m, walls, detail);
  const west = (z: number) => shore(-1, z),
    east = (z: number) => shore(1, z);
  let id = 1;
  // An open entrance square on the old street, and the longer grey brick
  // courtyards facing the broad reach of water alongside the hotel.
  // The road crosses the forecourt diagonally and clips the first west lot.
  house(15, 23, 8, 14.7, ++id, [-1], street, true, "wood", "hotel");
  house(-24, -15, 17, 26.95, ++id, [1], street, true, "court");
  house(15, 23, 15.25, 26.95, ++id, [-1], street, true, "wood");
  house(-24, -15, 27.5, 39.2, ++id, [1], street, true, "wood");
  house(15, 23, 27.5, 39.2, ++id, [-1], street, true, "wood");
  for (const [a, b, kind] of [
    [4, 15, "court"],
    [15.55, 26, "wood"],
    [26.7, 38.4, "court"],
    [39, 47.5, "lime"],
    [48, 56.6, "wood"],
  ] as const) {
    house(-14.3, -5.1, a, b, ++id, [1], west, kind === "court", kind);
  }
  for (const side of [-1, 1]) {
    const d = side * 2.67;
    const left = Math.min(d, d + side * 9.2);
    // Recess both gables to keep the patio and garden beyond the plaza path.
    house(
      left,
      left + 9.2,
      41.9,
      49,
      ++id,
      [-side],
      street,
      side > 0,
      undefined,
      side > 0 ? "cafe" : "pine",
    );
    house(left, left + 9.2, 49.5, 56.8, ++id, [-side], street);
  }

  const westBank: Front[] = ["court", "wood", "lime", "court", "wood", "books", "lime", "wood"];
  const eastBank: Front[] = ["wood", "lime", "court", "court", "lime", "court", "wood", "lime"];
  let lot = 0;
  for (const [start, end, n] of [
    [63.3, 89.4, 3],
    [94.6, 119.4, 3],
    [124.6, 139.8, 2],
  ]) {
    for (let j = 0; j < n; j++) {
      const north = start + (j * (end - start)) / n;
      const south = start + ((j + 1) * (end - start)) / n - 0.43;
      const gap = 2.55 + rand() * 0.32;
      house(-10.65, -gap, north, south, ++id, [1], street);
      house(gap, 10.85, north, south, ++id, [-1], street);
      house(
        -13.25,
        -4.66 - rand() * 0.5,
        north,
        south,
        ++id,
        [1],
        west,
        westBank[lot] === "court",
        westBank[lot],
      );
      house(
        4.66 + rand() * 0.43,
        14,
        north,
        south,
        ++id,
        [-1],
        east,
        eastBank[lot] === "court",
        eastBank[lot],
      );
      lot++;
      if (start < 120) house(-41, -31, north, south, ++id, [], undefined, true);
    }
  }
  // The silhouette continues behind the public lanes.
  for (let x = -84; x < 40; x += 11.1) house(x, x + 10.4, 145.4, 155, ++id, []);
  for (let z = 2; z < 139; z += 14) {
    for (const x of z < 65 ? [32] : [18, 34]) house(x, x + 9.2, z, z + 13.45, ++id, []);
  }
  for (const x of [onBank(-1, 138), onBank(1, 138), street(138)]) {
    const corner = (d: number, h: number, z = 138.0) => p(x - d, quay + h, z);
    walls.wall(corner(-2.78, 0), corner(2.78, 0), 3.28);
    walls.door(corner(-0.87, 0, 137.96), corner(0.87, 0, 137.96), 2.38);
    for (const side of [-0.91, 0, 0.91])
      m.beam(corner(side, 0, 137.93), corner(side, 2.42, 137.93), 0.13, oak);
    m.beam(corner(-1.1, 2.43, 137.93), corner(1.1, 2.43, 137.93), 0.15, oak);
    m.beam(corner(-2.91, 3.22), corner(2.91, 3.22), 0.22, tile);
    m.face(
      corner(-2.95, 3.32),
      corner(-2.95, 3.02, 137.49),
      corner(2.95, 3.02, 137.49),
      corner(2.95, 3.32),
      tile,
      0,
      "tile",
    );
  }
  const timber = detail.mesh(true, (_, y) => 0.68 + 0.32 * T.MathUtils.smoothstep(y, quay, quay + 0.96));
  const fittings = new T.LOD()
    .addLevel(new T.Group().add(timber, lamps.mesh(night)), 0)
    .addLevel(new T.Group(), 220, 0.1);
  return {
    group: new T.Group().add(m.mesh(), walls.mesh(night), fittings),
    lamps: [...lamps.centers, ...sconces],
  };
}
