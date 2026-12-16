"""Build the Dongqian Lake relief and shoreline from pinned GeoTIFF blocks.

Run from the project root with Python 3, NumPy, SciPy and ContourPy.
Sources, download commands and licenses: public/dongqian/terrain.txt.
"""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import json
import zlib

import contourpy
import numpy as np
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[1]
SURVEY = json.loads((ROOT / "public/dongqian/paths.json").read_text())
WAYS = SURVEY["ways"]
# N29 E121 is PixelIsPoint. Column 2390, row 839 are anchored at
# 121°39′50″ E, 29°46′01″ N. Columns 2048–3071 are in TIFF block column 2.
X0, Z0 = 2390 - 2048, 839
# Metres per arc second along the parallel and meridian at the origin (WGS84).
DX, DZ = 26.864147901456562, 30.79125670745106
EAST, SOUTH = 304, 272

# WorldCover N27 E120 uses PixelIsArea. Sample pixel centres, including the
# one-degree offset in longitude and this block window's upper-left corner.
WX = (19 * 1024 + np.arange(1024) + 0.5) * 0.3 * DX - (3600 + 2390) * DX
WZ = (2 * 1024 + np.arange(2048) + 0.5) * 0.3 * DZ - Z0 * DZ


def unpack(path, checksum, landcover=False):
    body = path.read_bytes()
    if sha256(body).hexdigest() != checksum:
        raise ValueError(f"Unexpected TIFF block at {path}. Check the product revision.")
    data = np.frombuffer(zlib.decompress(body), np.uint8)
    if landcover:
        return data.reshape(1024, 1024)
    # TIFF predictor 3 differences the four big-endian byte planes row-wise.
    planes = data.reshape(1024, 4096).cumsum(axis=1, dtype=np.uint8).reshape(1024, 4, 1024)
    return planes.transpose(0, 2, 1).copy().view(">f4")[:, :, 0].astype(float)


def area(ring):
    points = np.asarray(ring)
    x, z = points.T
    return (x[:-1] @ z[1:] - x[1:] @ z[:-1]) / 2


def simplify(points, tolerance):
    """Split a polyline at the point with the largest perpendicular error."""
    a, b = points[0], points[-1]
    edge = b - a
    u = np.clip((points - a) @ edge / (edge @ edge), 0, 1)
    error = np.linalg.norm(points - a - u[:, None] * edge, axis=1)
    i = np.argmax(error)
    if error[i] <= tolerance:
        return [a]
    return simplify(points[:i + 1], tolerance) + simplify(points[i:], tolerance)


def polygon(ring, tolerance):
    start = np.argmin(ring[:-1, 1])
    points = np.roll(ring[:-1], -start, axis=0)
    far = np.argmax(points[:, 1])
    north = simplify(points[:far + 1], tolerance)
    south = simplify(np.vstack((points[far:], points[0])), tolerance)
    return np.rint(north + south + [points[0]]).astype(int).tolist()


def fit_shore(points):
    """Join the mapped south bank and the causeway to the raster outline."""
    def replace(start, end, insert):
        points[points.index(start) + 1:points.index(end)] = insert

    # Meet the road at each abutment. The dam extends another 20 m onto land.
    replace([313, 151], [243, 229], [[267, 148], [254, 165], [242, 180]])
    replace([-1081, -524], [-1063, -593], [[-1083, -545], [-1074, -566]])
    # Hanling's quay sits at 45° to the world axes. Slightly overlap the
    # ground under the three outer walls, never beneath the main canal.
    def local(u, v):
        return [round(-198 + (u + v) / np.sqrt(2), 2),
                round(2922 + (v - u) / np.sqrt(2), 2)]
    # The lake outline cuts straight across the canal mouth (nodes 18–20).
    # Keep the cut open under the ring road and continue around the quays.
    shore = SURVEY["hanlingShore"]
    inlet = [
        local(13.5, 0.25), local(51.6, 0.25), local(51.6, 155.6),
        local(-87.6, 155.6), local(-87.6, 0.25), local(-13.5, 0.25),
    ]
    replace([-163, 2819], [-1847, 3118], shore[:19] + inlet + shore[20:] + WAYS["163383197"])


def shoreline(cover):
    labels, _ = ndi.label(cover == 80)
    # Seed in the south lake. Exclude nearby ponds and unrelated channels.
    water = labels == labels[820, 530]
    assert 250000 < water.sum() < 255000
    smooth = ndi.gaussian_filter(water.astype(float), sigma=0.8)
    rings = contourpy.contour_generator(x=WX, y=WZ, z=smooth, name="serial").lines(0.5)
    coast = polygon(max(rings, key=area), 4.0)
    fit_shore(coast)
    # Negative signed area denotes dry land within the water body. Xiayu
    # and the islands along the central causeway have independent models.
    islets = []
    for ring in rings:
        if area(ring) > -1000:
            continue
        x, z = ring.mean(axis=0)
        if -1100 < x < 260 and abs(z - 0.55 * x) < 110:
            continue
        islets.append(polygon(ring, 2.9))
    assert len(islets) == 6

    # Locate stretches of built-up shoreline using WorldCover class 50.
    # Homes use a procedural shape. The mask only selects neighbourhoods.
    built = ndi.gaussian_filter((cover == 50).astype(float), sigma=2.5)
    developed = []
    for i, ((x, z), (u, v)) in enumerate(zip(coast, coast[1:])):
        d = np.hypot(u - x, v - z)
        px = (x + u) / 2 + 29 * (v - z) / d
        pz = (z + v) / 2 - 29 * (u - x) / d
        if built[np.abs(WZ - pz).argmin(), np.abs(WX - px).argmin()] > 0.34:
            developed.append(i)
    return water, coast, islets, developed


def rasterize(rings, xs, zs):
    """Even-odd scan conversion of the open water and its island holes."""
    water = np.zeros((len(zs), len(xs)), dtype=bool)
    for ring in rings:
        for (a, b), (c, d) in zip(ring, ring[1:]):
            if b == d:
                continue
            rows = (zs >= min(b, d)) & (zs < max(b, d))
            water[rows] ^= xs < a + (zs[rows, None] - b) * (c - a) / (d - b)
    return water


def relief(source, coast):
    # Preserve the original one-arc-second grid and every inland elevation.
    xs = np.arange(-EAST, EAST + 1) * DX
    zs = np.arange(-SOUTH, SOUTH + 1) * DZ
    metres = source[Z0-SOUTH:Z0+SOUTH+1, X0-EAST:X0+EAST+1] - 1.5
    water = rasterize([coast], xs, zs)
    # Guard one native cell diagonal, then ease the slope into the bank.
    # Small islands are modelled separately at the local waterline.
    distance = np.full_like(metres, 68.)
    # The DSM also records vegetation. Give the southern walking/cycle path
    # a clearance corridor, or tall returns can protrude through the asphalt
    # more than a metre even though its centre line lies on level ground.
    lines = [coast] + [WAYS[k] for k in ("1107873418", "1198164020", "1198164024", "56405580")]
    for (ax, az), (bx, bz) in (pair for path in lines for pair in zip(path, path[1:])):
        dx, dz = bx - ax, bz - az
        cols = (xs >= min(ax, bx) - 68) & (xs <= max(ax, bx) + 68)
        rows = (zs >= min(az, bz) - 68) & (zs <= max(az, bz) + 68)
        region = np.ix_(rows, cols)
        q, r = xs[cols] - ax, zs[rows, None] - az
        t = np.clip((q * dx + r * dz) / (dx * dx + dz * dz), 0, 1)
        distance[region] = np.minimum(distance[region], np.hypot(q - dx * t, r - dz * t))
    diagonal = np.hypot(DX, DZ)
    t = np.clip((distance - diagonal) / (68 - diagonal), 0, 1)
    metres *= t * t * (3 - 2 * t)
    metres[water] = 0
    assert metres.shape == (545, 609) and 500 < metres.max() < 800
    return np.rint(10 * metres).astype("<i2")


def report(reference, rings):
    # Hold out each modelled site, including the previous Hanling location.
    x, z = np.meshgrid(WX, WZ)
    keep = ~(((x > -1240) & (x < 500) & (z > -690) & (z < 340)) |
             ((x > -1850) & (x < 40) & (z > 2700) & (z < 3540)))
    result = rasterize(rings, WX, WZ)
    mismatch = ((reference ^ result) & keep).sum()
    union = ((reference | result) & keep).sum()
    print(f"WorldCover fit outside modelled sites: {mismatch} mismatched cells, IoU {1-mismatch/union:.4%}")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("north", type=Path, help="Copernicus block at column 2, row 0")
    parser.add_argument("south", type=Path, help="Copernicus block at column 2, row 1")
    parser.add_argument("cover_north", type=Path, help="WorldCover block at column 19, row 2")
    parser.add_argument("cover_south", type=Path, help="WorldCover block at column 19, row 3")
    parser.add_argument("--compare", type=Path, help="Optional previous shoreline JSON")
    args = parser.parse_args()
    north = unpack(args.north, "648fb8db01147288e75cd8fbba369bdae231b920bda3f9ce127410926157da4d")
    south = unpack(args.south, "9c3d1079bcfcdc521adde5c3d5f97203946e3af1a895f59ae07a9c54e5ed77d2")
    a = unpack(args.cover_north, "91948e019df559b4d28868f341d54c6380fc31b835308886db61f312457514ce", True)
    b = unpack(args.cover_south, "1d87c04215623cda3be48391c8f15aa8d144c355250f6f2e92a0c72d4085ab6a", True)
    reference, lake, islands, built_up = shoreline(np.vstack((a, b)))
    grid = relief(np.vstack((north, south)), lake)
    if args.compare:
        old = json.loads(args.compare.read_text())
        report(reference, [old] if isinstance(old, list) else [old["coast"], *old["islets"]])
    report(reference, [lake, *islands])
    outline = {"coast": lake, "islets": islands, "developed": built_up}
    path = ROOT / "scenes/dongqian/terrain/shoreline.json"
    path.write_text(json.dumps(outline, separators=(",", ":")) + "\n")
    (ROOT / "public/dongqian/terrain.bin").write_bytes(grid.tobytes())
    print(f"{len(lake)-1} coast segments, {len(islands)} islets, max elevation {grid.max()/10:.1f} m")
