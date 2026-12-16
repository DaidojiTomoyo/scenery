#!/usr/bin/env node
/**
 * Extract real geographic data for Beijing's Summer Palace (颐和园):
 * 1. Projects OpenStreetMap water bodies, islands, Long Corridor, bridges,
 *    and landmarks into metric coordinates -> public/summer-palace/paths.json
 * 2. Downloads only the overlapping Copernicus GLO-30 DEM COG tiles
 *    (N39 E116 + N40 E116) via HTTP Range requests, stitches them at native
 *    1 arc-second resolution, calibrates to Kunming Lake waterline, and writes
 *    -> public/summer-palace/terrain.bin (Int16 decimetres above lake level)
 * 3. Writes attribution & regeneration docs -> public/summer-palace/terrain.txt
 *
 * Usage:
 *   node scripts/summer-palace/fetch-data.mjs [/tmp/summer-palace.osm]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { inflateSync } from "node:zlib";

const ROOT = resolve(import.meta.dirname, "../..");
const OUT_DIR = resolve(ROOT, "public/summer-palace");
mkdirSync(OUT_DIR, { recursive: true });

// Metric origin centered on the Foxiang Ge – Kunming Lake axis.
// Exact integer arc-second anchor: 116°16'05"E (col 965), 39°59'31"N (row 29 in N39).
const ORIGIN_COL = 965; // 116 + 965 / 3600 = 116.26805556° E
const ORIGIN_ROW_N39 = 29; // 40 - 29 / 3600 = 39.99194444° N
const LON0 = 116 + ORIGIN_COL / 3600;
const LAT0 = 40 - ORIGIN_ROW_N39 / 3600;
const RAD = Math.PI / 180;
// WGS84 metres per arc-second at LAT0 (39.9919°N)
const DX = (111319.490793 * Math.cos(LAT0 * RAD)) / 3600; // ~23.694 m
const DZ = 111035.0 / 3600; // ~30.843 m
const MX = DX * 3600;
const MZ = DZ * 3600;

const GRID_W = 513;
const GRID_H = 513;
const HALF_W = (GRID_W - 1) / 2; // 256
const HALF_H = (GRID_H - 1) / 2; // 256

function project(lon, lat) {
  return [+((lon - LON0) * MX).toFixed(2), +((LAT0 - lat) * MZ).toFixed(2)];
}

// ---------------------------------------------------------------------------
// 1. Parse OpenStreetMap XML
// ---------------------------------------------------------------------------
async function loadOsmXml() {
  const argPath = process.argv[2] ?? "/tmp/summer-palace.osm";
  if (existsSync(argPath)) return readFileSync(argPath, "utf8");
  console.log("Fetching OpenStreetMap data for Summer Palace...");
  const url = "https://api.openstreetmap.org/api/0.6/map?bbox=116.253,39.979,116.279,40.004";
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OSM download failed: ${res.status}`);
  const xml = await res.text();
  writeFileSync(argPath, xml, "utf8");
  return xml;
}

function simplifyLine(pts, tol) {
  if (pts.length <= 2) return pts;
  const a = pts[0],
    b = pts[pts.length - 1];
  const vx = b[0] - a[0],
    vz = b[1] - a[1];
  const len2 = vx * vx + vz * vz;
  let best = -1,
    bestD2 = tol * tol;
  for (let i = 1; i < pts.length - 1; i++) {
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((pts[i][0] - a[0]) * vx + (pts[i][1] - a[1]) * vz) / len2)) : 0;
    const dx = pts[i][0] - (a[0] + t * vx);
    const dz = pts[i][1] - (a[1] + t * vz);
    const d2 = dx * dx + dz * dz;
    if (d2 > bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  if (best < 0) return [a, b];
  return [...simplifyLine(pts.slice(0, best + 1), tol).slice(0, -1), ...simplifyLine(pts.slice(best), tol)];
}

function extractOsm(xml) {
  const nodes = new Map();
  for (const m of xml.matchAll(/<node\s+id="(\d+)"[^>]*lat="([^"]+)"[^>]*lon="([^"]+)"/g)) {
    nodes.set(m[1], project(Number(m[3]), Number(m[2])));
  }
  const ways = new Map();
  for (const m of xml.matchAll(/<way\s+id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) {
    const tags = {};
    for (const t of m[2].matchAll(/<tag k="([^"]+)" v="([^"]+)"\/>/g)) tags[t[1]] = t[2];
    const nds = [...m[2].matchAll(/<nd ref="(\d+)"\/>/g)].map((x) => x[1]);
    ways.set(m[1], { tags, nds });
  }
  const wayPts = (id, simplifyTol = 0) => {
    const w = ways.get(String(id));
    if (!w) throw new Error(`Missing OSM way ${id}`);
    const pts = w.nds.map((n) => nodes.get(n)).filter(Boolean);
    return simplifyTol > 0 ? simplifyLine(pts, simplifyTol) : pts;
  };
  const wayRing = (id, simplifyTol = 1.5) => {
    const pts = wayPts(id);
    if (pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) {
      pts.pop();
    }
    const simplified = simplifyTol > 0 ? simplifyLine([...pts, pts[0]], simplifyTol).slice(0, -1) : pts;
    return simplified;
  };
  const centroid = (pts) => [
    +(pts.reduce((s, p) => s + p[0], 0) / pts.length).toFixed(2),
    +(pts.reduce((s, p) => s + p[1], 0) / pts.length).toFixed(2),
  ];

  // Stitch Kunming Lake north main basin outer ring (ways 43959793 + 43959847)
  const northA = wayPts(43959793);
  const northB = wayPts(43959847);
  const kunmingNorthRaw = [...northA.slice(0, -1), ...northB.slice(0, -1)];
  const kunmingNorth = simplifyLine([...kunmingNorthRaw, kunmingNorthRaw[0]], 2.2).slice(0, -1);

  // South basin (藻鉴堂湖 / 南湖, way 29228801)
  const kunmingSouth = wayRing(29228801, 2.5);
  // West basin (团城湖 / 西湖, way 24487587) + north-west cove (way 24804872)
  const westLake = wayRing(24487587, 2.5);
  const farmingCove = wayRing(24804872, 2.0);
  // Back Lake & Suzhou Street canal
  const backLakeWest = wayRing(43976658, 2.0);
  const suzhouCanal = wayRing(29229089, 2.0);
  const backLakeEast = wayRing(43976672, 2.0);
  // Xiequyuan pond
  const xiequPond = wayRing(341357971, 1.5);

  // Islands inside Kunming Lake & West Causeway segments
  const zhichunIsland = wayRing(43959853, 1.2);
  const zhichunWestIslet = wayRing(43959850, 1.2);
  const westCausewayIslands = [43959843, 24487626, 1414634201, 29228876, 43959807].map((id) => wayRing(id, 1.8));
  const suzhouIslet = wayRing(43959856, 1.8);

  // South Lake Island: way 43959847 forms its north/west/east shore meeting Kunming north & south basins;
  // derive clean closed South Lake Island footprint from the south arc of 43959847 + its bridge abutment.
  const southIslandArc = simplifyLine(northB, 2.0);

  // Key Phase 1–4 landmarks (exact projected centroids & footprints)
  const landmarks = {
    foxiangGe: centroid(wayRing(43977851, 0)),
    zhihuiHai: centroid(wayRing(43977852, 0)),
    paiyunHall: centroid(wayRing(43977820, 0)),
    paiyunGate: centroid(wayRing(43977845, 0)),
    yunhuiArch: centroid(wayRing(43977846, 0)),
    marbleBoat: centroid(wayRing(727042890, 0)),
    zhichunPavilion: centroid(wayRing(43977862, 0)),
    wenchangPavilion: centroid(wayRing(579104637, 0)),
    kuoruPavilion: centroid(wayRing(43977788, 0)),
    bronzeOx: nodes.get("269708600"),
    hanxuHall: centroid(wayRing(627822201, 0)),
    dragonKingTemple: centroid(wayRing(43977775, 0)),
    renshouHall: centroid(wayRing(43977911, 0)),
    deheyuan: centroid(wayRing(43978820, 0)),
    yulanHall: centroid(wayRing(579104635, 0)),
    leshouHall: centroid(wayRing(43977893, 0)),
    xiequGarden: centroid(wayRing(341357972, 0)),
    suzhouStreet: nodes.get("4471021689"),
    northGate: centroid(wayRing(43977861, 0)),
    jingmingTower: nodes.get("5008827128"),
    // Jade Spring Hill Yufeng Pagoda (玉泉山玉峰塔, anchored to real DEM summit)
    yufengPagoda: [-2179.5, -92.5],
  };

  // Key paths & bridges
  const longCorridor = wayPts(43978818, 0.8);
  const seventeenArchBridge = wayPts(187196435, 0);
  const westCausewayBridges = {
    jiehu: wayPts(1079144102, 0),
    binfeng: wayPts(1079143809, 0),
    yudai: wayPts(43976657, 0),
    jing: wayPts(1414634202, 0),
    lian: wayPts(1081642024, 0),
    liu: wayPts(1081950257, 0),
  };

  // Building footprints (Phase 1 exact footprints)
  const footprints = {
    foxiangGe: wayRing(43977851, 0),
    zhihuiHai: wayRing(43977852, 0),
    paiyunHall: wayRing(43977820, 0),
    paiyunGate: wayRing(43977845, 0),
    yunhuiArch: wayRing(43977846, 0),
    marbleBoat: wayRing(727042890, 0),
    zhichunPavilion: wayRing(43977862, 0),
  };

  return {
    attribution: "© OpenStreetMap contributors, https://www.openstreetmap.org/copyright",
    license: "https://opendatacommons.org/licenses/odbl/1-0/",
    projection: "WGS84, metres east (+X) and south (+Z) from the origin",
    origin: [+LON0.toFixed(8), +LAT0.toFixed(8)],
    grid: { width: GRID_W, depth: GRID_H, dx: DX, dz: DZ },
    water: {
      kunmingNorth,
      kunmingSouth,
      westLake,
      farmingCove,
      backLakeWest,
      suzhouCanal,
      backLakeEast,
      xiequPond,
    },
    islands: {
      zhichun: zhichunIsland,
      zhichunWest: zhichunWestIslet,
      southIslandArc,
      westCauseway: westCausewayIslands,
      suzhouIslet,
    },
    paths: {
      longCorridor,
      seventeenArchBridge,
      westCausewayBridges,
    },
    landmarks,
    footprints,
  };
}

// ---------------------------------------------------------------------------
// 2. Minimal COG GeoTIFF Reader (HTTP Range + DEFLATE + Predictor 3)
// ---------------------------------------------------------------------------
async function fetchRange(url, start, end) {
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
  if (res.status !== 206 && res.status !== 200) {
    throw new Error(`HTTP ${res.status} fetching ${url} bytes=${start}-${end}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function readCogIfd0(url) {
  // Fetch first 64 KB — always contains TIFF header + IFD0 + tile offset/bytecount arrays on Copernicus COGs.
  const head = await fetchRange(url, 0, 65535);
  const le = head.toString("ascii", 0, 2) === "II";
  const u16 = (buf, off) => (le ? buf.readUInt16LE(off) : buf.readUInt16BE(off));
  const u32 = (buf, off) => (le ? buf.readUInt32LE(off) : buf.readUInt32BE(off));
  const magic = u16(head, 2);
  if (magic !== 42) throw new Error(`Expected classic TIFF (42), got ${magic}`);
  const ifdOff = u32(head, 4);
  const count = u16(head, ifdOff);
  const tags = {};
  const typeSizes = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8 };
  for (let i = 0; i < count; i++) {
    const entry = ifdOff + 2 + i * 12;
    const tag = u16(head, entry);
    const type = u16(head, entry + 2);
    const num = u32(head, entry + 4);
    const size = (typeSizes[type] ?? 4) * num;
    const valOff = size <= 4 ? entry + 8 : u32(head, entry + 8);
    if (size <= 4) {
      tags[tag] = type === 3 ? u16(head, valOff) : u32(head, valOff);
    } else if (tag === 324 || tag === 325) {
      // TileOffsets (324) / TileByteCounts (325)
      let buf = head;
      let base = valOff;
      if (valOff + size > head.length) {
        buf = await fetchRange(url, valOff, valOff + size - 1);
        base = 0;
      }
      const arr = new Uint32Array(num);
      for (let k = 0; k < num; k++) arr[k] = u32(buf, base + k * 4);
      tags[tag] = arr;
    }
  }
  return {
    url,
    width: tags[256],
    height: tags[257],
    tileW: tags[322],
    tileH: tags[323],
    compression: tags[259],
    predictor: tags[317] ?? 1,
    tileOffsets: tags[324],
    tileByteCounts: tags[325],
    tilesX: Math.ceil(tags[256] / tags[322]),
    tileCache: new Map(),
  };
}

async function decodeCogTile(cog, tx, ty) {
  const idx = ty * cog.tilesX + tx;
  if (cog.tileCache.has(idx)) return cog.tileCache.get(idx);
  const off = cog.tileOffsets[idx];
  const len = cog.tileByteCounts[idx];
  console.log(`  Fetching tile (${tx},${ty}) [${(len / 1024).toFixed(0)} KB] from ${cog.url.slice(-34)}...`);
  const raw = await fetchRange(cog.url, off, off + len - 1);
  const inflated = cog.compression === 8 || cog.compression === 32946 ? inflateSync(raw) : raw;
  const W = cog.tileW,
    H = cog.tileH;
  const out = new Float32Array(W * H);
  if (cog.predictor === 3) {
    // TIFF floating-point horizontal differencing across 4 big-endian byte planes per row
    const tmp = Buffer.allocUnsafe(4);
    for (let r = 0; r < H; r++) {
      const rowBase = r * W * 4;
      // Undo horizontal byte differencing across the whole 4*W row
      const row = new Uint8Array(W * 4);
      let acc = 0;
      for (let i = 0; i < W * 4; i++) {
        acc = (acc + inflated[rowBase + i]) & 0xff;
        row[i] = acc;
      }
      for (let c = 0; c < W; c++) {
        tmp[0] = row[c];
        tmp[1] = row[W + c];
        tmp[2] = row[2 * W + c];
        tmp[3] = row[3 * W + c];
        out[r * W + c] = tmp.readFloatBE(0);
      }
    }
  } else {
    for (let i = 0; i < W * H; i++) out[i] = inflated.readFloatLE(i * 4);
  }
  cog.tileCache.set(idx, out);
  return out;
}

async function sampleCog(cog, col, row) {
  const c = Math.max(0, Math.min(cog.width - 1, col));
  const r = Math.max(0, Math.min(cog.height - 1, row));
  const tx = Math.floor(c / cog.tileW);
  const ty = Math.floor(r / cog.tileH);
  const tile = await decodeCogTile(cog, tx, ty);
  return tile[(r - ty * cog.tileH) * cog.tileW + (c - tx * cog.tileW)];
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i],
      [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

async function buildTerrain(survey) {
  const baseUrl = "https://copernicus-dem-30m.s3.amazonaws.com";
  const urlN39 = `${baseUrl}/Copernicus_DSM_COG_10_N39_00_E116_00_DEM/Copernicus_DSM_COG_10_N39_00_E116_00_DEM.tif`;
  const urlN40 = `${baseUrl}/Copernicus_DSM_COG_10_N40_00_E116_00_DEM/Copernicus_DSM_COG_10_N40_00_E116_00_DEM.tif`;
  console.log("Reading Copernicus GLO-30 COG headers (N39 E116 + N40 E116)...");
  const [cog39, cog40] = await Promise.all([readCogIfd0(urlN39), readCogIfd0(urlN40)]);

  const raw = new Float32Array(GRID_W * GRID_H);
  for (let gz = 0; gz < GRID_H; gz++) {
    const rowN39 = ORIGIN_ROW_N39 + (gz - HALF_H);
    const cog = rowN39 < 0 ? cog40 : cog39;
    const r = rowN39 < 0 ? 3600 + rowN39 : rowN39;
    for (let gx = 0; gx < GRID_W; gx++) {
      const col = ORIGIN_COL + (gx - HALF_W);
      raw[gz * GRID_W + gx] = await sampleCog(cog, col, r);
    }
  }

  // Estimate Kunming Lake baseline water elevation from samples strictly inside Kunming Lake
  const lakeSamples = [];
  const waterPolys = [survey.water.kunmingNorth, survey.water.kunmingSouth];
  for (let gz = 0; gz < GRID_H; gz++) {
    const z = (gz - HALF_H) * DZ;
    if (z < -500 || z > 1000) continue;
    for (let gx = 0; gx < GRID_W; gx++) {
      const x = (gx - HALF_W) * DX;
      if (x < -700 || x > 500) continue;
      if (waterPolys.some((p) => pointInPoly(x, z, p))) {
        lakeSamples.push(raw[gz * GRID_W + gx]);
      }
    }
  }
  lakeSamples.sort((a, b) => a - b);
  const lakeBase = lakeSamples[Math.floor(lakeSamples.length * 0.25)] ?? 50.4;
  console.log(`Measured Kunming Lake DEM baseline: ${lakeBase.toFixed(2)} m ASL (${lakeSamples.length} samples)`);

  // Compute heights relative to Kunming Lake and lightly suppress urban building clutter
  // east/south of the park while preserving Longevity Hill, Jade Spring Hill, and Western Hills.
  const out = new Int16Array(GRID_W * GRID_H);
  let maxParkH = 0,
    maxWestH = 0,
    jadeSpringH = 0;
  const [yx, yz] = survey.landmarks.yufengPagoda;

  for (let gz = 0; gz < GRID_H; gz++) {
    const z = (gz - HALF_H) * DZ;
    for (let gx = 0; gx < GRID_W; gx++) {
      const x = (gx - HALF_W) * DX;
      let h = raw[gz * GRID_W + gx] - lakeBase;

      // Suppress flat urban Haidian district buildings far east/south of the park (x > 950 or z > 1450)
      const inHills = x < -1400 || (x < 850 && z < -450 && z > -1150) || z < -2200;
      if (!inHills && (x > 920 || z > 1450)) {
        // Clamp urban high-rise DSM spikes to gentle ground level outside the park
        h = Math.min(h, 4.5);
      }
      // Inside main water polygons, gently sink below waterline (-2.0 m) unless on Longevity Hill or islands
      const onIsland =
        pointInPoly(x, z, survey.islands.zhichun) ||
        pointInPoly(x, z, survey.islands.zhichunWest) ||
        survey.islands.westCauseway.some((p) => pointInPoly(x, z, p));
      if (!onIsland && waterPolys.some((p) => pointInPoly(x, z, p))) {
        h = Math.min(h, -1.8);
      }

      if (x > -500 && x < 700 && z > -1050 && z < -450) maxParkH = Math.max(maxParkH, h);
      if (x < -1600) maxWestH = Math.max(maxWestH, h);
      if (Math.hypot(x - yx, z - yz) < 90) jadeSpringH = Math.max(jadeSpringH, h);

      out[gz * GRID_W + gx] = Math.max(-3200, Math.min(32000, Math.round(h * 10)));
    }
  }
  console.log(
    `Peak heights above lake -> Longevity Hill: ${maxParkH.toFixed(1)} m | Jade Spring Hill: ${jadeSpringH.toFixed(1)} m | Western Hills: ${maxWestH.toFixed(1)} m`,
  );

  // Store exact little-endian Int16 buffer
  const buf = Buffer.allocUnsafe(out.length * 2);
  for (let i = 0; i < out.length; i++) buf.writeInt16LE(out[i], i * 2);
  writeFileSync(resolve(OUT_DIR, "terrain.bin"), buf);
  return { lakeBase, maxParkH, jadeSpringH, maxWestH, bytes: buf.length };
}

async function main() {
  const xml = await loadOsmXml();
  const survey = extractOsm(xml);
  const stats = await buildTerrain(survey);
  writeFileSync(
    resolve(OUT_DIR, "paths.json"),
    JSON.stringify(survey, null, 0) + "\n",
    "utf8",
  );
  const txt = `北京 · 颐和园地理数据说明与署名

1. 高程数据（terrain.bin，托管于 Cloudflare R2）
- 来源：Copernicus GLO-30 Digital Surface Model (N39 E116 与 N40 E116 图幅)
- 链接：https://registry.opendata.aws/copernicus-dem/
- 署名：© DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
- 网格规格：${GRID_W} × ${GRID_H} 原始 1 角秒格网（约 ${(GRID_W * DX / 1000).toFixed(2)} × ${(GRID_H * DZ / 1000).toFixed(2)} 公里），原点东经 ${LON0.toFixed(6)}°、北纬 ${LAT0.toFixed(6)}°，单位为相对昆明湖基准面（海拔约 ${stats.lakeBase.toFixed(1)} 米）的有符号分米（Int16 LE）。
- 实测特征：万寿山高出水面约 ${stats.maxParkH.toFixed(1)} 米，玉泉山高出水面约 ${stats.jadeSpringH.toFixed(1)} 米，远景西山最高约 ${stats.maxWestH.toFixed(1)} 米。

2. 湖岸线、岛屿、建筑与步道（paths.json）
- 来源：OpenStreetMap (© OpenStreetMap contributors)
- 许可：Open Database License (ODbL 1.0) https://opendatacommons.org/licenses/odbl/1-0/
- 包含：昆明湖、藻鉴堂湖、团城湖、后湖、苏州街河道、谐趣园荷池、长廊、佛香阁/排云殿中轴、石舫、知春亭、十七孔桥、南湖岛与西堤六桥投影坐标。

3. 重新生成方法
在项目根目录运行：
  node scripts/summer-palace/fetch-data.mjs

4. 使用声明
本数据仅用于虚拟漫游展示，包含局部岸线简化与建筑外观估算，不可用于实地导航或测绘。
`;
  writeFileSync(resolve(OUT_DIR, "terrain.txt"), txt, "utf8");
  console.log(`Wrote paths.json, terrain.txt, and terrain.bin (${(stats.bytes / 1024).toFixed(1)} KB).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
