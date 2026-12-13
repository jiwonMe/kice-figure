"""Build the local river atlas from the public ministry GIS ZIP.

Usage: python3 scripts/maps/prepare-korea-rivers.py /path/to/tb_riverlist.zip
Dependencies: pyproj, pyshp, shapely 2, numpy, and this project's npm packages.
See docs/maps.md for the source edition and coordinate conventions.
"""

from collections.abc import Iterable
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import pyproj
import shapefile
import shapely
from shapely.geometry import shape
from shapely.geometry.polygon import orient

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src" / "maps" / "data"
SHA256 = "f47bb8b0f4d784bd667eb6ea3b6c85ef2cb08d9448631ca93b2554b37fcf71e3"
SOURCE = "https://www.data.go.kr/data/15165046/fileData.do"
PROJECT = pyproj.Transformer.from_crs(3857, 5179, always_xy=True)
SCALE = 2  # metres per integer step


def districts():
    # Use the same topology as the figure renderer. River names are not
    # unique, so the search index includes intersecting districts, not pixels.
    query = """
        import atlas from "./src/maps/data/korea-20250101.json" with { type: "json" };
        import { feature } from "topojson-client";
        const data=feature(atlas,atlas.objects.districts).features;
        console.log(JSON.stringify(data.map(q=>[q.properties.id,q.geometry])));
    """
    rows = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", query], cwd=ROOT
    ))
    return [r[0] for r in rows], shapely.STRtree([shape(r[1]).buffer(0) for r in rows])


def convert(points):
    return np.stack(PROJECT.transform(points[:, 0], points[:, 1]), axis=1)


def polygons(geometry):
    if geometry.is_empty:
        return
    if geometry.geom_type == "Polygon":
        yield orient(geometry, sign=-1.0)
    else:
        for part in geometry.geoms:
            yield from polygons(part)


def delta(n: int) -> Iterable[str]:
    value = (n << 1) ^ (n >> 31)
    while value >= 32:
        yield chr(63 + 32 + (value & 31))
        value >>= 5
    yield chr(63 + value)


def ring_code(ring):
    tokens = []
    prev_x = prev_y = 0
    for a, b in ring.coords:
        x, y = round(a / SCALE), round(b / SCALE)
        if (x, y) == (prev_x, prev_y):
            continue
        tokens.extend(delta(x - prev_x))
        tokens.extend(delta(y - prev_y))
        prev_x, prev_y = x, y
    return "".join(tokens)


def write(name, data):
    path = OUT / (name + ".json")
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(path.name, f"{path.stat().st_size:,} bytes")


def connect_sections(rows, source):
    # Some rivers have a different ID on either side of an administrative
    # handover. Match both the name and banks in ground space. A common
    # district alone cannot distinguish channels with the same name.
    tree = shapely.STRtree(source)
    groups = list(range(len(rows)))

    def root(n):
        while groups[n] != n:
            n = groups[n]
        return n

    for i, water in enumerate(source):
        x, y, right, top = water.bounds
        box = shapely.box(x - SCALE, y - SCALE, right + SCALE, top + SCALE)
        for j in tree.query(box):
            if j < i and rows[i][1] == rows[j][1] and water.dwithin(source[j], SCALE):
                a, b = sorted([root(i), root(j)])
                groups[b] = a

    for i, row in enumerate(rows):
        if root(i) != i:
            row.append(rows[root(i)][0])


def main(path: Path):
    if sha256(path.read_bytes()).hexdigest() != SHA256:
        raise ValueError(f"Check the 2026-09-14 edition of {SOURCE} before rebuilding")
    ids, tree = districts()
    rows, shapes, source = [], {}, {}
    with shapefile.Reader(str(path), encoding="cp949") as reader:
        for record in reader.iterShapeRecords():
            props = record.record
            code, name = str(props["rivcd"]), props["rivnm"].strip()
            national = int(props["rivgrd"] == 0)
            geometry = shapely.transform(shape(record.shape.__geo_interface__), convert)
            if not geometry.is_valid:
                geometry = geometry.buffer(0)
            codes = sorted(ids[i] for i in tree.query(geometry, predicate="intersects"))
            # Keep narrow branches and islands, including on close-up maps.
            simple = geometry.simplify(16 if national else 32, preserve_topology=True)
            # Round vertices together before fixing narrow slivers. Precision
            # reduction alone can strand an island outside a simplified bank.
            simple = shapely.set_precision(simple, SCALE, mode="pointwise")
            if not simple.is_valid:
                simple = simple.buffer(0)
            regions = [[ring_code(p.exterior), *map(ring_code, p.interiors)] for p in polygons(simple)]
            if not regions or len(code) != 7 or code in shapes or not name:
                raise ValueError(code)
            rows.append([code, name, national, "".join(codes), round(geometry.area/10000)])
            shapes[code] = regions
            source[code] = geometry
    if len(rows) != 3873 or sum(row[2] for row in rows) != 89:
        raise ValueError("Unexpected river counts")
    rows.sort(key=lambda row: (-row[2], -row[4], row[0]))
    connect_sections(rows, [source[row[0]] for row in rows])
    write("korea-river-index", rows)
    write("korea-river-shapes", {k: shapes[k] for k in sorted(shapes)})


if __name__ == "__main__":
    main(Path(sys.argv[1]))
