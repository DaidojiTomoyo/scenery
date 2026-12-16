"""Extract the West Lake relief from an unmodified Copernicus GLO-30 cloud-optimized GeoTIFF block.

Run from the repository root. Requires Python 3 and NumPy. The input is geospatial
height data. The web app only consumes the local, quantized 353 x 353 sample grid.
See public/lake/terrain.txt for attribution and scripts/terrain.py --help for usage.
"""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import zlib

import numpy as np


def block(path):
    # The offset and checksum pin the source to this COG revision. Fail closed
    # if the upstream publisher ever rearranges the internal TIFF tiles.
    body = path.read_bytes()
    digest = "79e0d1fd5e88321b69be990d723e9c649c939d82aad5984c03e57e9a7abe6e16"
    if sha256(body).hexdigest() != digest:
        raise ValueError("Expected bytes 33455075-36606017 of the documented N30 E120 GeoTIFF")
    data = np.frombuffer(zlib.decompress(body), np.uint8).reshape(1024, 4096)
    # TIFF predictor 3: undo byte differences, then interleave the four byte planes.
    planes = data.cumsum(axis=1, dtype=np.uint8).reshape(1024, 4, 1024)
    return planes.transpose(0, 2, 1).copy().view(">f4")[:, :, 0].astype(float)


def smooth(x):
    t = np.clip(x, 0, 1)
    return t * t * (3 - 2 * t)


def relief(source):
    # +X east, +Z south, distances in metres. Ease the southern part of the
    # survey to the existing illustrated shoreline, anchoring Leifeng Hill.
    x, z = np.meshgrid(np.arange(-5120, 6145, 32), np.arange(-5632, 5633, 32))
    south = smooth((z + 1050) / 2250)
    lon = 120.13404 + x / 96300 + .00722 * south
    lat = 30.24674 - z / 110860 - .00203 * south
    # PixelIsPoint, one arc second. Internal tile column 0, row 2.
    u = (lon - 120) * 3600
    v = (31 - lat) * 3600 - 2048
    i, j = u.astype(int), v.astype(int)
    assert i.min() >= 0 and j.min() >= 0 and max(i.max(), j.max()) < 1023
    line = lambda k: source[k, i] * (i + 1 - u) + source[k, i+1] * (u-i)
    sampled = line(j) * (j + 1 - v) + line(j+1) * (v-j)
    # The lake is flat at 7.5 m in this tile. Suppress individual buildings
    # in the alluvial plain, where a separate procedural city is rendered.
    padded = np.pad(sampled, 1, mode="edge")
    local = np.median([padded[r:r+len(z), c:c+len(x)] for r in range(3) for c in range(3)], axis=0)
    metres = np.maximum(0, np.minimum(sampled, local + 12) - 7.5)
    urban = np.maximum(smooth((x-1300)/850), smooth((-z-2000)/1000)) * smooth((1800-z)/750)
    metres *= 1 - urban * (1-smooth((local-30)/43))
    assert metres.shape == (353,353) and 250 < metres.max() < 452
    return np.rint(12 * np.sqrt(metres)).astype(np.uint8)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("block", type=Path, help="Compressed TIFF block from the AWS GLO-30 N30 E120 tile")
    args = parser.parse_args()
    grid = relief(block(args.block))
    output = Path(__file__).resolve().parents[1] / "public/lake/terrain.bin"
    output.write_bytes(grid.tobytes())
    print(f"{output.name}: {grid.size} samples, max {(grid.max()/12)**2:.1f} m above lake")
