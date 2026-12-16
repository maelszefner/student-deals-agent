#!/usr/bin/env python3
"""
Builds a geo-tiled static supermarket database from QLever OpenStreetMap Planet.

Outputs compact 0.5 deg x 0.5 deg tiles under data/stores/tiles/b{lat_band}/{lat_idx}_{lon_idx}.json
and an index at data/stores/manifest.json.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import io
import json
import math
import re
import shutil
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Dict, List, Optional, Tuple

QLEVER_ENDPOINT = "https://qlever.dev/api/osm-planet"

# Regional bounding boxes: (south, west, north, east)
COUNTRY_BOXES: Dict[str, List[Tuple[float, float, float, float]]] = {
    "ES": [
        (35.8, -9.5, 43.9, 4.4),    # Mainland Spain + Balearics
        (27.5, -18.3, 29.5, -13.3), # Canary Islands
    ],
    "FR": [
        (41.3, -5.2, 51.2, 9.7),    # Metropolitan France + Corsica
    ],
    "CH": [
        (45.8, 5.9, 47.9, 10.6),    # Switzerland
    ],
}

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT_DIR = REPO_ROOT / "data" / "stores"
USER_AGENT = "StudentDealsStoreTiler/2.0 (https://github.com/maelszefner/student-deals-agent)"


def build_sparql(countries: List[str]) -> str:
    box_clauses: List[str] = []
    for cc in countries:
        boxes = COUNTRY_BOXES.get(cc)
        if not boxes:
            raise ValueError(
                f"No bounding box configured for country '{cc}'. Supported: {sorted(COUNTRY_BOXES.keys())}"
            )
        for s, w, n, e in boxes:
            box_clauses.append(
                f"(geof:latitude(?c) >= {s} && geof:latitude(?c) <= {n} && "
                f"geof:longitude(?c) >= {w} && geof:longitude(?c) <= {e})"
            )

    bbox_filter = " ||\n    ".join(box_clauses)
    return f"""PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
SELECT ?name ?brand ?street ?house ?city (geof:latitude(?c) AS ?lat) (geof:longitude(?c) AS ?lon) WHERE {{
  ?s osmkey:shop ?shop ;
     geo:hasGeometry/geo:asWKT ?g .
  FILTER(?shop IN ("supermarket", "discount", "hypermarket"))
  BIND(geof:centroid(?g) AS ?c)
  FILTER(
    {bbox_filter}
  )
  OPTIONAL {{ ?s osmkey:name ?name }}
  OPTIONAL {{ ?s osmkey:brand ?brand }}
  OPTIONAL {{ ?s <https://www.openstreetmap.org/wiki/Key:addr:street> ?street }}
  OPTIONAL {{ ?s <https://www.openstreetmap.org/wiki/Key:addr:housenumber> ?house }}
  OPTIONAL {{ ?s <https://www.openstreetmap.org/wiki/Key:addr:city> ?city }}
}}"""


def query_qlever_csv(sparql: str, timeout_sec: int = 120) -> List[Dict[str, str]]:
    body = urllib.parse.urlencode({"query": sparql}).encode("utf-8")
    last_err: Optional[Exception] = None

    for attempt in range(3):
        req = urllib.request.Request(
            QLEVER_ENDPOINT,
            data=body,
            method="POST",
            headers={
                "Accept": "text/csv",
                "User-Agent": USER_AGENT,
            },
        )
        try:
            t0 = time.time()
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                if resp.status != 200:
                    raise RuntimeError(f"HTTP {resp.status}")
                raw = resp.read().decode("utf-8", errors="replace")
            rows = list(csv.DictReader(io.StringIO(raw)))
            print(
                f"QLever returned {len(rows):,} raw rows in {time.time() - t0:.2f}s.",
                flush=True,
            )
            return rows
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, RuntimeError) as exc:
            last_err = exc
            print(f"  [retry {attempt + 1}] QLever query failed ({exc})", file=sys.stderr, flush=True)
            time.sleep(2.5 * (attempt + 1))

    raise RuntimeError(f"QLever query failed after retries: {last_err}")


def normalize_name(brand: str, name: str) -> Optional[str]:
    raw = (brand or name or "").strip()
    if not raw:
        return None
    return re.sub(r"\s+", " ", raw)


def extract_address(street: str, house: str, city: str) -> Optional[str]:
    s = street.strip()
    h = house.strip()
    c = city.strip()
    street_part = " ".join(part for part in (s, h) if part)
    if street_part and c:
        return f"{street_part}, {c}"
    if street_part:
        return street_part
    if c:
        return c
    return None


def match_countries(lat: float, lon: float, countries: List[str]) -> List[str]:
    matched: List[str] = []
    for cc in countries:
        for s, w, n, e in COUNTRY_BOXES.get(cc, []):
            if s <= lat <= n and w <= lon <= e:
                matched.append(cc)
                break
    return matched


def parse_and_dedupe(
    rows: List[Dict[str, str]],
    countries: List[str],
) -> Tuple[List[Tuple[str, float, float, Optional[str]]], Dict[str, int]]:
    deduped: Dict[Tuple[str, float, float], Tuple[str, float, float, Optional[str]]] = {}
    cc_seen: Dict[str, set] = {cc: set() for cc in countries}

    for row in rows:
        name = normalize_name(row.get("brand") or "", row.get("name") or "")
        if not name:
            continue

        try:
            lat_r = round(float(row["lat"]), 5)
            lon_r = round(float(row["lon"]), 5)
        except (KeyError, TypeError, ValueError):
            continue

        addr = extract_address(
            row.get("street") or "",
            row.get("house") or "",
            row.get("city") or "",
        )
        key = (name.lower(), round(lat_r, 3), round(lon_r, 3))

        for cc in match_countries(lat_r, lon_r, countries):
            cc_seen[cc].add(key)

        existing = deduped.get(key)
        if existing is None or (existing[3] is None and addr is not None):
            deduped[key] = (name, lat_r, lon_r, addr)

    stores = sorted(deduped.values(), key=lambda s: (s[1], s[2], s[0]))
    per_country_counts = {cc: len(keys) for cc, keys in cc_seen.items()}
    return stores, per_country_counts


def tile_coords(lat: float, lon: float) -> Tuple[int, int, int, str]:
    lat_idx = math.floor(lat * 2.0)
    lon_idx = math.floor(lon * 2.0)
    lat_band = math.floor(lat_idx / 4.0)
    key = f"b{lat_band}/{lat_idx}_{lon_idx}"
    return lat_band, lat_idx, lon_idx, key


def write_tiles(
    stores: List[Tuple[str, float, float, Optional[str]]],
    countries: List[str],
    out_dir: Path,
) -> Tuple[int, int, int, Dict[str, Path]]:
    tiles_dir = out_dir / "tiles"
    if tiles_dir.exists():
        shutil.rmtree(tiles_dir)
    tiles_dir.mkdir(parents=True, exist_ok=True)

    grouped: Dict[str, List[Tuple[str, float, float, Optional[str]]]] = {}
    folder_counts: Dict[int, int] = {}

    for store in stores:
        lat_band, _, _, key = tile_coords(store[1], store[2])
        grouped.setdefault(key, []).append(store)

    tile_keys = sorted(grouped.keys())
    total_bytes = 0
    written_files: Dict[str, Path] = {}

    for key in tile_keys:
        bucket = grouped[key]
        brands: List[str] = []
        brand_to_idx: Dict[str, int] = {}
        rows: List[list] = []

        for name, lat_r, lon_r, addr in bucket:
            b_idx = brand_to_idx.get(name)
            if b_idx is None:
                b_idx = len(brands)
                brands.append(name)
                brand_to_idx[name] = b_idx
            if addr:
                rows.append([b_idx, lat_r, lon_r, addr])
            else:
                rows.append([b_idx, lat_r, lon_r])

        band = int(key.split("/")[0][1:])
        folder_counts[band] = folder_counts.get(band, 0) + 1

        tile_path = tiles_dir / f"{key}.json"
        tile_path.parent.mkdir(parents=True, exist_ok=True)
        payload = json.dumps({"b": brands, "s": rows}, ensure_ascii=False, separators=(",", ":"))
        tile_path.write_text(payload, encoding="utf-8")
        total_bytes += len(payload.encode("utf-8"))
        written_files[key] = tile_path

    manifest = {
        "version": 1,
        "tileStepDeg": 0.5,
        "generatedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "countries": countries,
        "totalStores": len(stores),
        "totalTiles": len(tile_keys),
        "tiles": tile_keys,
    }
    manifest_path = out_dir / "manifest.json"
    manifest_text = json.dumps(manifest, ensure_ascii=False, separators=(",", ":"))
    manifest_path.write_text(manifest_text, encoding="utf-8")
    total_bytes += len(manifest_text.encode("utf-8"))

    max_files_per_dir = max(folder_counts.values(), default=0)
    return len(tile_keys), total_bytes, max_files_per_dir, written_files


def main() -> int:
    parser = argparse.ArgumentParser(description="Build geo-tiled supermarket JSON database.")
    parser.add_argument(
        "--countries",
        nargs="+",
        default=["ES", "FR", "CH"],
        help="ISO 3166-1 alpha-2 country codes (default: ES FR CH)",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=DEFAULT_OUT_DIR,
        help=f"Output directory (default: {DEFAULT_OUT_DIR})",
    )
    args = parser.parse_args()

    countries = [c.strip().upper() for c in args.countries if c.strip()]
    sparql = build_sparql(countries)
    print(f"Querying QLever OSM Planet for countries: {', '.join(countries)}...", flush=True)
    rows = query_qlever_csv(sparql, timeout_sec=120)

    stores, per_country_counts = parse_and_dedupe(rows, countries)
    total_tiles, total_bytes, max_per_dir, written_files = write_tiles(stores, countries, args.out_dir)

    print("\n=== Store Tiling Summary ===", flush=True)
    for cc in countries:
        print(f"  {cc} bbox: {per_country_counts.get(cc, 0):,} unique stores", flush=True)
    print(f"  Total unique stores: {len(stores):,}", flush=True)
    print(f"  Total tiles written: {total_tiles:,}", flush=True)
    print(f"  Max files/subfolder: {max_per_dir}", flush=True)
    print(f"  Total disk size:     {total_bytes / (1024 * 1024):.2f} MB", flush=True)

    palleja_tile = written_files.get("b20/82_3")
    if palleja_tile and palleja_tile.exists():
        data = json.loads(palleja_tile.read_text(encoding="utf-8"))
        has_mercadona = any("mercadona" in b.lower() for b in data.get("b", []))
        print(f"  Palleja tile b20/82_3: {len(data.get('s', []))} stores, Mercadona={has_mercadona}", flush=True)
    else:
        print("  WARNING: Palleja tile b20/82_3 was not generated.", flush=True)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
