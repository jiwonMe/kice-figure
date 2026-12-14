"""Generate editable Korean topographic sheets from verified GLO-30 tiles.

Run with Python 3.11+, numpy, rasterio and scipy. Only grid elevations,
geographic limits, lettering and editorial annotation are stored in the
example. No pre-traced relief paths or screenshots are used.
"""

import argparse
import json
import math
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import rasterio
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
TILES = {
    "N33_00_E126_00": "61cdc972f8e3a8c05da9fd52ed965f86eb6e21579f583a69da0a566211059221",
    "N37_00_E128_00": "69036070795162395dcea060375abba2d448dc2a5b74949844784466191b707c",
    "N37_00_E130_00": "779be0ecc06dbaba9a3bbe4bfd2e83e760bb875e1a960cc6d2e21f75a5e1a0bf",
    "N38_00_E128_00": "ef70790d1e4c889f6a0965b7f39fb8627e5682ddad7cc893cf61084af8c7c012",
}
CREDIT = (
    "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 "
    "provided under COPERNICUS by the European Union and ESA; all rights reserved"
)
NOTICE = (
    "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability "
    "for any use of the Copernicus WorldDEM-30. Redistributors must retain these notices and comply with Article 6. "
    "https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf"
)


@lru_cache(maxsize=2)
def read_tile(cache, tile):
    key = f"Copernicus_DSM_COG_10_{tile}_DEM"
    path = cache / (key + ".tif")
    if tile not in TILES:
        raise ValueError("Unverified tile " + tile)
    if not path.exists():
        with urlopen(f"https://copernicus-dem-30m.s3.amazonaws.com/{key}/{key}.tif", timeout=90) as r:
            raw = r.read()
        if sha256(raw).hexdigest() != TILES[tile]:
            raise ValueError("Unexpected download " + tile)
        cache.mkdir(exist_ok=True, parents=True)
        path.write_bytes(raw)
    if sha256(path.read_bytes()).hexdigest() != TILES[tile]:
        raise ValueError("Tile checksum mismatch " + tile)
    with rasterio.open(path) as src:
        if src.crs.to_epsg() != 4326:
            raise ValueError("Expected WGS84")
        return src.read(1), ~src.transform


def lengths(lat):
    a = math.radians(lat)
    return (
        111412.84 * math.cos(a) - 93.5 * math.cos(3 * a) + 0.118 * math.cos(5 * a),
        111132.92 - 559.82 * math.cos(2 * a) + 1.175 * math.cos(4 * a) - 0.0023 * math.cos(6 * a),
    )


def sample(cache, q):
    lon, lat = q["center"]["lon"], q["center"]["lat"]
    tile = f"N{math.floor(lat):02d}_00_E{math.floor(lon):03d}_00"
    z, inv = read_tile(cache, tile)
    w, h = q["frame"][2:]
    mx, my = lengths(lat)
    dx, dy = q["span"] / (2 * mx), q["span"] * h / w / (2 * my)
    bounds = {
        "west": round(lon - dx, 8),
        "south": round(lat - dy, 8),
        "east": round(lon + dx, 8),
        "north": round(lat + dy, 8),
    }
    left, top = inv * (bounds["west"], bounds["north"])
    right, bottom = inv * (bounds["east"], bounds["south"])
    pad = 12
    i, j = math.floor(top) - pad, math.floor(left) - pad
    end_i, end_j = math.ceil(bottom) + pad, math.ceil(right) + pad
    if i < 0 or j < 0 or end_i > z.shape[0] or end_j > z.shape[1]:
        raise ValueError("Survey runs outside " + tile)

    # Sample at pixel centres. Smooth before downsampling; cap the number of
    # cells to keep the native observation sheet editable on modest hardware.
    def axis(a, b, start):
        size = 1 + round((b - a) / q["sample"])
        return np.linspace(a - 0.5 - start, b - 0.5 - start, size)

    rows = axis(top, bottom, i)
    cols = axis(left, right, j)
    if len(rows) * len(cols) > 65536:
        raise ValueError("Increase sample spacing")
    patch = ndimage.gaussian_filter(z[i:end_i, j:end_j], q["smoothing"])
    values = ndimage.map_coordinates(patch, np.meshgrid(rows, cols, indexing="ij"), order=3)
    geo = {
        **bounds,
        "source": f"Copernicus DEM GLO-30 · 2021 · {tile}",
        "credit": CREDIT,
        "notice": NOTICE,
        "tags": q["tags"],
    }
    return np.round(values.astype(float), 1).tolist(), geo


def draw(cache, q):
    x, y, w, h = q["frame"]
    values, geo = sample(cache, q)

    def position(p):
        return {
            "x": round(w * (p["lon"] - geo["west"]) / (geo["east"] - geo["west"]), 4),
            "y": round(h * (geo["north"] - p["lat"]) / (geo["north"] - geo["south"]), 4),
        }

    areas = []
    for item in q["rings"]:
        a = {k: v for k, v in item.items() if k not in ("lon", "lat")}
        a.update(position(item), strokeWidth=3.45 if w > 345 else 3.1, haloWidth=1.9, dash=[4.9, 2.65])
        areas.append(a)
    m = {
        "type": "isolineMap",
        "name": q["name"],
        "x": x,
        "y": y,
        "width": w,
        "height": h,
        "fontSize": q["fontSize"],
        "strokeWidth": q["strokeWidth"],
        "frameWidth": 1.05,
        "grid": {
            **q["grid"],
            "generate": True,
            "smooth": True,
            "labels": "tags",
            "geo": geo,
            "values": values,
        },
        "lines": [],
        "areas": areas,
    }
    b = q["scaleBar"].copy()
    b.update(
        width=round(w * b.pop("metres") / q["span"], 4), boxed=True, alignValue=True, strokeWidth=2.05
    )
    m["scaleBar"] = b
    if "summit" in q:
        s = q["summit"]
        m["stations"] = [
            {
                "id": s["label"]["text"],
                "position": position(s),
                "symbol": "summit",
                "radius": s["radius"],
                "label": {**s["label"], "fontSize": 19, "haloWidth": 6.6},
            }
        ]
    if "captions" in q:
        m["annotations"] = [{**v, "haloWidth": round(v["fontSize"] * 0.35, 2)} for v in q["captions"]]
    return m


def format_file(doc):
    # A line per row keeps numerical edits small in version control.
    grids = [m["grid"].pop("values") for m in doc["marks"]]
    for index, m in enumerate(doc["marks"]):
        m["grid"]["values"] = f"@values{index}"
    text = json.dumps(doc, indent=2, ensure_ascii=False)
    for index, values in enumerate(grids):
        rows = ",\n".join("          " + json.dumps(r, separators=(",", ":")) for r in values)
        text = text.replace(f'"@values{index}"', "[\n" + rows + "\n        ]")
    return text + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=ROOT / "test-results" / "terrain")
    parser.add_argument("--output", type=Path, default=ROOT / "examples" / "reference")
    parser.add_argument("--check", action="store_true")
    opt = parser.parse_args()
    if not opt.check:
        opt.output.mkdir(parents=True, exist_ok=True)
    for key, case in json.loads((HERE / "sheets.json").read_text()).items():
        path = opt.output / (key + ".figure.json")
        marks = [draw(opt.cache, m) for m in case["maps"]]
        text = format_file(
            {"figureVersion": 1, "page": case["page"], "background": "white", "marks": marks}
        )
        if opt.check:
            if path.read_text() != text:
                raise ValueError("Regenerate " + path.name)
        else:
            path.write_text(text)
        print(key, len(text), flush=True)


if __name__ == "__main__":
    main()
