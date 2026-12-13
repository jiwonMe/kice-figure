"""Prepare supplemental geography layers using Shapely 2 and local GeoJSON.

Usage: python3 scripts/maps/prepare-region-sets.py <GeoJSON directory>
See docs/maps.md for source editions, attribution, and classification rules.
"""

from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

import shapely
from shapely.geometry import shape, mapping, MultiPolygon
from shapely.geometry.polygon import orient

ROOT = Path(__file__).resolve().parents[2]
FILES = Path(sys.argv[1])
SOURCE = {
    "ne_10m_admin_1_states_provinces.geojson":
        "22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5",
    "ne_10m_admin_1_states_provinces_lakes.geojson":
        "ff5e330cf097a639cc413ab849814d605ba76307235e3a9eba5d1aa0491beba1",
    "dg-belgien-2026.geojson":
        "fec826207b1683666e9d05708299ec07eb3211749740166db328d08c5a7b828f",
}


def read(name):
    content = (FILES / name).read_bytes()
    if sha256(content).hexdigest() != SOURCE[name]:
        raise ValueError("Check the source edition of " + name)
    return json.loads(content)["features"]


def admin(lakes=False):
    source = "ne_10m_admin_1_states_provinces" + ("_lakes" if lakes else "") + ".geojson"
    return [f for f in read(source) if f["properties"]["adm0_a3"] in {"BEL", "JPN", "GBR", "USA"}]


def dissolve(rows):
    return shapely.union_all([shape(r["geometry"]) for r in rows])


def encode(area):
    if area.is_empty or not area.is_valid:
        raise ValueError("Invalid region")
    parts = list(shapely.get_parts(area))
    if any(p.geom_type != "Polygon" for p in parts):
        raise ValueError("Non-polygon region")
    return mapping(MultiPolygon([orient(p, sign=-1) for p in parts]))


def record(code, name, english, polygons, **extra):
    return dict(id=code, name=name, english=english, geometry=encode(polygons), **extra)


def belgium(data):
    # The eastern border differs between source scales. Use the finer German
    # polygon as supplied. Keep the two original Walloon pieces (including
    # Comines-Warneton), dropping slivers where the two outer borders cross.
    def region(code):
        return dissolve(r for r in data if r["properties"]["gu_a3"] == code)

    german = shape(read("dg-belgien-2026.geojson")[0]["geometry"])
    french = []
    for piece in shapely.get_parts(region("BWR")):
        fragments = shapely.get_parts(piece.difference(german))
        kept = max(fragments, key=lambda g: g.area)
        if any(g.area > 0.002 for g in fragments if g != kept):
            raise ValueError("Review the Walloon border")
        french.append(kept)
    return [
        record("BE-NL", "네덜란드어권", "Dutch", region("BFR")),
        record("BE-FR", "프랑스어권", "French", shapely.union_all(french)),
        record("BE-DE", "독일어권", "German", german),
        record("BE-BI", "브뤼셀 수도 이중 언어권", "Brussels", region("BCR")),
    ]


# Census Bureau divisions, including DC in South Atlantic. Census regions
# are disjoint unions of divisions. Never infer membership from name spelling.
USA = [
    ("뉴잉글랜드", "New England", "CT ME MA NH RI VT"),
    ("중부 대서양", "Middle Atlantic", "NJ NY PA"),
    ("동북중부", "East North Central", "IL IN MI OH WI"),
    ("서북중부", "West North Central", "IA KS MN MO NE ND SD"),
    ("남부 대서양", "South Atlantic", "DE DC FL GA MD NC SC VA WV"),
    ("동남중부", "East South Central", "AL KY MS TN"),
    ("서남중부", "West South Central", "AR LA OK TX"),
    ("산악", "Mountain", "AZ CO ID MT NV NM UT WY"),
    ("태평양", "Pacific", "AK CA HI OR WA"),
]
US_REGIONS = [
    ("북동부", "Northeast", [1, 2]),
    ("중서부", "Midwest", [3, 4]),
    ("남부", "South", [5, 6, 7]),
    ("서부", "West", [8, 9]),
]
JAPAN = [
    ("홋카이도", "Hokkaido", 1, 1),
    ("도호쿠", "Tohoku", 2, 7),
    ("간토", "Kanto", 8, 14),
    ("주부", "Chubu", 15, 23),
    ("긴키", "Kinki", 24, 30),
    ("주고쿠", "Chugoku", 31, 35),
    ("시코쿠", "Shikoku", 36, 39),
    ("규슈·오키나와", "Kyushu and Okinawa", 40, 47),
]
UK = [
    ("잉글랜드", "England", "ENG"),
    ("스코틀랜드", "Scotland", "SCT"),
    ("웨일스", "Wales", "WLS"),
    ("북아일랜드", "Northern Ireland", "NIR"),
]


def grouped(data, lake_data, iso, definitions):
    rows = [f for f in data if f["properties"]["adm0_a3"] == iso]
    wet = {f["properties"]["adm1_code"]: f for f in lake_data}
    seen = set()
    groups = []
    for code, name, english, keys in definitions:
        parts = []
        for row in rows:
            p = row["properties"]
            key = p["gu_a3"] if iso == "GBR" else p["iso_3166_2"]
            if key not in keys:
                continue
            if p["adm1_code"] in seen:
                raise ValueError("Duplicate " + key)
            seen.add(p["adm1_code"])
            parts.append(row)
        extra = {}
        if iso == "USA":
            extra["inland"] = encode(dissolve(wet[f["properties"]["adm1_code"]] for f in parts))
        groups.append(record(code, name, english, dissolve(parts), **extra))
    if len(seen) != len(rows):
        raise ValueError("Missing members of " + iso)
    return groups


def main():
    data, lakes = admin(), admin(True)
    us = [("US-D" + str(i), name, en, ["US-" + s for s in states.split()])
          for i, (name, en, states) in enumerate(USA, 1)]
    areas = [("US-R" + str(i), name, en, [s for j in nos for s in us[j - 1][3]])
             for i, (name, en, nos) in enumerate(US_REGIONS, 1)]
    jp = [("JP-R" + str(i), name, en, [f"JP-{n:02}" for n in range(a, b + 1)])
          for i, (name, en, a, b) in enumerate(JAPAN, 1)]
    uk = [("GB-" + suffix, name, en, [suffix]) for name, en, suffix in UK]
    result = {
        "056:language": ["언어권", belgium(data)],
        "826:nations": ["구성국", grouped(data, lakes, "GBR", uk)],
        "392:regions": ["8개 지방", grouped(data, lakes, "JPN", jp)],
        "840:regions": ["인구조사 4대 권역", grouped(data, lakes, "USA", areas)],
        "840:divisions": ["인구조사 9개 소권역", grouped(data, lakes, "USA", us)],
    }
    subprocess.run(["node", "scripts/maps/pack-region-sets.mjs"], check=True, cwd=ROOT,
                   input=json.dumps(result).encode())


if __name__ == "__main__":
    main()
