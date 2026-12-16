"""Extract Dongqian's mapped footpaths and buildings from an OpenStreetMap XML crop.

curl -fsSL 'https://api.openstreetmap.org/api/0.6/map?bbox=121.649,29.762,121.670,29.774' -o /tmp/dq.osm
curl -fsSL 'https://api.openstreetmap.org/api/0.6/map?bbox=121.639,29.731,121.672,29.745' -o /tmp/dq-south.osm
python3 scripts/dongqian_paths.py /tmp/dq.osm /tmp/dq-south.osm

Only projected coordinates and feature identifiers are retained. The output is
a separate, reusable ODbL database. Units are metres in the terrain's frame.
"""
from pathlib import Path
import json
import math
import sys
import xml.etree.ElementTree as ET

LON = 121 + 2390 / 3600
LAT = 30 - 839 / 3600
OUTPUT = Path(__file__).resolve().parents[1] / "public/dongqian/paths.json"
ROADS = [974890576, 974890575, 974890574, 974890573, 253432754, 974886695, 974886694]
WALKS = [1195613300, 1195613301, 1195613302, 1195613303, 1195613304, 1134677593,
         1134677594, 1134677595, 1481178577, 1481178576]
BERTHS = list(range(974908295, 974908334))
AREAS = [974908334, 974908335, 974908336, 974895610, 974935543, 974890571, 974891859, 974890572,
         1481178599, 974951057, 974950582]
HANLING = [1198164020, 1198164024, 974950583, *range(985839345, 985839351)]
BUILDINGS = list(range(1481178578, 1481178599))


def main(center, south):
    root = ET.parse(center).getroot()
    root.extend(ET.parse(south).getroot())
    nodes = {int(p.get("id")): [round((float(p.get("lon")) - LON) * 96710.93245, 2),
                                round((LAT - float(p.get("lat"))) * 110848.52415, 2)]
             for p in root.findall("node")}
    ways = {int(w.get("id")): w for w in root.findall("way")}
    coordinates = {}
    for key in ROADS + WALKS + AREAS + BUILDINGS + BERTHS + HANLING:
        points = [nodes[int(n.get("ref"))] for n in ways[key].findall("nd")]
        if key in AREAS + BUILDINGS:
            assert points[0] == points[-1]
            points.pop()
        coordinates[key] = points
    for a, b in zip(ROADS, ROADS[1:]):
        if coordinates[a][-1] != coordinates[b][0]:
            raise ValueError(f"Road topology changed between {a} and {b}")
    def line(way_id):
        return [nodes[int(n.get("ref"))] for n in ways[way_id].findall("nd")]

    # Keep the eastern cycle link, southern road and curved bridge separate.
    # The road and cycleway meet at one mapped node west of the grass hill.
    coordinates[1107873418] = line(1107873418)[:73]
    coordinates[1107871416] = line(1107871416)[:7]
    coordinates[1107873414] = line(1107873414)
    coordinates[163383197] = line(163383197)[436:622]
    # Keep the quay joins explicit. The mapped lake closes across the
    # mouth of the stream, which our model continues into the village.
    coordinates[56405580] = line(56405580)[:6]
    shore = line(163383197)[323:436]
    assert shore[26] == coordinates[974950583][0]
    assert coordinates[1198164020][0] == coordinates[1107873418][0]
    assert coordinates[1198164020][-1] == coordinates[1198164024][4]
    assert coordinates[1198164024][-1] == coordinates[56405580][0]
    assert coordinates[1107873418][30] == coordinates[1107871416][-1]
    assert coordinates[1107873414][-1] == coordinates[1107871416][0]
    assert math.dist(coordinates[163383197][60], [-1465, 3307]) < 1
    data = {
        "attribution": "© OpenStreetMap contributors, https://www.openstreetmap.org/copyright",
        "license": "https://opendatacommons.org/licenses/odbl/1-0/",
        "projection": "WGS84, metres east and south from the origin",
        "origin": [LON, LAT],
        "eastMetresPerDegree": 96710.93245, "southMetresPerDegree": 110848.52415,
        "nodes": {k: nodes[k] for k in [10577991163, 10577991162, 12582618638, 13585331975,
                                        12582618650, 13707977761]},
        "hanlingShore": shore,
        "roads": ROADS, "footways": WALKS, "buildings": BUILDINGS,
        "ways": coordinates,
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf8")
    for key in ROADS[1::2]:
        pts = coordinates[key]
        print(key, round(sum(math.dist(a,b) for a,b in zip(pts,pts[1:])), 2), "m")


if __name__ == "__main__":
    main(*sys.argv[1:])
