"""Run: python scripts/import_hotels.py [--refresh]. Requires Python 3.9+.

Uses the project's SerpApi proxy by default. Set SERPAPI_KEYS to comma-separated
server-side keys for direct imports. Completed destinations are reused.
"""
import argparse
import json
import os
import sqlite3
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1] / "data"
DESTINATIONS = {
    "goa": "Goa India", "kashmir-ladakh": "Kashmir and Ladakh India",
    "rajasthan": "Rajasthan India", "kerala": "Kerala India", "manali-himachal": "Manali Himachal Pradesh India",
    "dubai": "Dubai UAE", "maldives": "Maldives", "bali": "Bali Indonesia", "thailand": "Thailand",
    "vietnam": "Vietnam", "switzerland": "Swiss Alps Switzerland", "singapore": "Singapore",
    "turkey": "Cappadocia Turkey", "japan": "Japan", "greece-santorini": "Santorini Greece",
}


def search(query, keys, direct):
    while keys or not direct:
        params = dict(engine="google_maps", type="search", q=query, hl="en")
        endpoint = "https://discoveryconvoy.com/api/serp"
        if direct:
            endpoint = "https://serpapi.com/search.json"
            params["api_key"] = keys[0]
        try:
            request = Request(endpoint + "?" + urlencode(params), headers={"User-Agent": "DiscoveryConvoy-HotelImporter/1.0", "Accept": "application/json"})
            with urlopen(request, timeout=45) as response:
                data = json.load(response)
        except HTTPError as error:
            if direct and error.code == 429:
                keys.pop(0)
                continue
            raise RuntimeError(f"Hotel search returned HTTP {error.code}") from None
        message = str(data.get("error", "")).lower()
        if direct and ("exhausted" in message or "run out of searches" in message):
            keys.pop(0)
            continue
        if message and "no results" not in message and "returned any results" not in message:
            raise RuntimeError("Hotel search failed for " + query)
        return data.get("local_results", [])
    raise RuntimeError("All configured keys are exhausted. Completed destinations are saved.")


def collect(region, keys, direct):
    hotels = {}
    for term in ("hotels", "resort hotels", "boutique hotels", "luxury hotels", "business hotels"):
        for row in search(f"{term} in {region}", keys, direct):
            categories = [row.get("type", ""), *(row.get("types") or [])]
            if not any("hotel" in c.lower() or "resort" in c.lower() for c in categories):
                continue
            image, name, place_id = row.get("thumbnail", ""), row.get("title"), row.get("place_id")
            if not name or not place_id or not image.startswith("https://"):
                continue
            hotels[place_id] = dict(place_id=place_id, name=name, thumbnail=image, images=[image],
                address=row.get("address", ""), type=row.get("type"), rating=row.get("rating", 0),
                reviews=row.get("reviews", 0), price="", rawPrice=0, location=region,
                link="https://www.google.com/maps/search/?" + urlencode(dict(api=1, query=name, query_place_id=place_id)))
            if len(hotels) == 20:
                return list(hotels.values())
    raise RuntimeError(f"{region}: found only {len(hotels)} qualifying properties")


def save(path, content):
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(content, encoding="utf-8")
    temp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    keys = list(dict.fromkeys(k.strip() for k in os.getenv("SERPAPI_KEYS", "").split(",") if k.strip()))
    direct = bool(keys)
    folder = ROOT / "destination-hotels"
    folder.mkdir(parents=True, exist_ok=True)
    schema = "CREATE TABLE IF NOT EXISTS destination_hotels (slug TEXT PRIMARY KEY, hotels_json TEXT NOT NULL);"
    statements = [schema]
    with sqlite3.connect(":memory:") as db:
        for slug, region in DESTINATIONS.items():
            path = folder / (slug + ".json")
            hotels = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
            if args.refresh or len(hotels) != 20:
                hotels = collect(region, keys, direct)
                save(path, json.dumps(hotels, ensure_ascii=False, indent=2) + "\n")
            values = db.execute("SELECT quote(?),quote(?)", (slug, json.dumps(hotels, ensure_ascii=False))).fetchone()
            statements.append("INSERT INTO destination_hotels VALUES (" + ",".join(values) +
                              ") ON CONFLICT(slug) DO UPDATE SET hotels_json=excluded.hotels_json;")
            print(slug, len(hotels), flush=True)
        sql = "\n".join(statements) + "\n"
        db.executescript(sql)
        save(ROOT / "destination-hotels.sql", sql)


if __name__ == "__main__":
    main()
