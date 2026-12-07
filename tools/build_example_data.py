"""Build explicitly labeled software examples, never participant responses.

No names or private roster are read by this tool. Ratings follow deterministic
genre-preference rules; all timestamps are fictional fixed demonstration values.
Run with Python 3; only standard-library dependencies are needed.
"""
from __future__ import annotations

import collections
import datetime as dt
import json
import math
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
NOTICE = "Sample data for software demonstration only. Not real participant responses."
AXIS = {
    "action & adventure": 0, "sci-fi & fantasy": 0,
    "dramas": 1, "international movies": 1,
    "comedies": 2, "cult movies": 2, "classic movies": 2,
    "children & family movies": 3,
    "horror movies": 4, "thrillers": 4,
}


def build():
    text = (ROOT / "site" / "catalog.js").read_text(encoding="utf-8-sig")
    match = re.search(r"window\.MOVIES\s*=\s*(\[.*\])\s*;?\s*$", text, re.S)
    if not match:
        raise ValueError("Expected the JSON-compatible window.MOVIES catalog")
    movies = json.loads(match.group(1))
    if len(movies) != 15:
        raise ValueError("This fixed example is defined for the 15-item catalog")
    groups = json.loads((ROOT / "analysis" / "clustering.json").read_text(encoding="utf-8"))["selected"]["groups"]
    grouped_ids = [item for group in groups for item in group["movieIds"]]
    if len(groups) != 5 or len(grouped_ids) != 15 or set(grouped_ids) != {movie["id"] for movie in movies}:
        raise ValueError("Expected the five computed groups to partition the actual 15-item catalog")
    profiles = []
    base = dt.datetime(2026, 12, 8, 10, 0, tzinfo=dt.timezone.utc)
    for index in range(15):
        favored, disliked = index % 5, (index + 2) % 5
        variant = index // 5
        weights = [2 if axis == favored else -2 if axis == disliked else (variant + axis) % 3 - 1 for axis in range(5)]
        ratings, times = {}, {}
        # Leave one unseen title in every computed group, rotating the held-out
        # member by profile. This spreads the ten rated titles across all groups.
        withheld = {group["movieIds"][(index + group_index) % len(group["movieIds"])]
                    for group_index, group in enumerate(groups)}
        rated_movies = [movie for movie in movies if movie["id"] not in withheld]
        for offset, movie in enumerate(rated_movies):
            affinities = [weights[AXIS[genre.strip().lower()]] for genre in movie["genres"]]
            # A fixed transparent rule, not random or observed human behavior.
            value = max(1, min(5, math.floor(3 + sum(affinities) / len(affinities) + 0.5)))
            ratings[movie["id"]] = value
            fictional_time = base + dt.timedelta(minutes=index * 30, seconds=offset * 10)
            times[movie["id"]] = fictional_time.isoformat(timespec="milliseconds").replace("+00:00", "Z")
        profiles.append({"id": f"example-f{index+1:02d}", "alias": f"Example {index+1:02d}",
                         "kind": "sample", "ratings": ratings, "times": times})
        assert all(sum(item not in ratings for item in group["movieIds"]) == 1 for group in groups)
    output = {
        "schema": "movie-picker-ratings-v1", "version": 1,
        "exportedAt": "2026-12-08T18:00:00.000Z", "kind": "sample",
        "catalogIds": [movie["id"] for movie in movies], "profiles": profiles,
        "notes": NOTICE + " All 150 rating values are algorithmically created from fixed genre-preference rules. Timestamps are fictional demonstration values, not actual entry or viewing times.",
        "sampleStatus": NOTICE,
        "sampleGeneration": "15 generic example profiles; one rotated unseen item in each of the five computed genre groups, with the remaining 10 items rated per profile; five fixed genre-affinity axes; no random draw or human observations; never use as a genuine participant evaluation.",
    }
    assert len(profiles) == 15 and sum(len(p["ratings"]) for p in profiles) == 150
    assert all(len(p["ratings"]) == 10 and p["kind"] == "sample" for p in profiles)
    assert set(r for p in profiles for r in p["ratings"].values()) == {1, 2, 3, 4, 5}
    assert len({json.dumps(p["ratings"], sort_keys=True) for p in profiles}) == 15
    folder = ROOT / "site" / "examples"
    folder.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(output, indent=2, ensure_ascii=False)
    (folder / "sample_ratings.json").write_text(serialized + "\n", encoding="utf-8")
    (folder / "sample_ratings.js").write_text("/* " + NOTICE + " */\nwindow.SAMPLE_RATINGS = " + serialized + ";\n", encoding="utf-8")
    print(json.dumps({"profiles": len(profiles), "example_ratings": 150, "kind": "sample", "rating_counts": dict(collections.Counter(r for p in profiles for r in p["ratings"].values())), "files": ["site/examples/sample_ratings.json", "site/examples/sample_ratings.js"]}, indent=2))


if __name__ == "__main__":
    build()
