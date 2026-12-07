"""Evaluate genuine application participant exports. Standard library only.

No arguments produces a truthful pending result. To evaluate an actual export:
    python analysis/evaluate.py --friends /path/to/ratings-export.json

Latest eligible liked item (>=4) held out per participant; at least three strictly
earlier catalog ratings required. Every method ranks unseen catalog items.
Popularity uses only observations strictly before each fold's holdout timestamp.
Profiles marked kind='sample' are excluded before their data is interpreted.
"""
from __future__ import annotations

import argparse
import collections
import csv
import datetime as dt
import hashlib
import json
import math
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
METHODS = ("signed_cosine", "signed_jaccard", "training_popularity")


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read_catalog(path):
    match = re.search(r"window\.MOVIES\s*=\s*(\[.*\])\s*;?\s*$", path.read_text(encoding="utf-8-sig"), re.S)
    if not match:
        raise ValueError("Catalog must contain a JSON-compatible window.MOVIES array")
    movies = json.loads(match.group(1))
    if not movies or len({str(m["id"]) for m in movies}) != len(movies):
        raise ValueError("Catalog needs nonempty unique ids")
    return movies


def timestamp(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.timestamp() if parsed.tzinfo else None
    except (ValueError, OverflowError):
        return None


def read_profiles(path, movies):
    payload = json.loads(path.read_text(encoding="utf-8-sig"))
    if payload.get("schema") != "movie-picker-ratings-v1" or payload.get("version") != 1:
        raise ValueError("Expected the application's movie-picker-ratings-v1 export")
    if not isinstance(payload.get("profiles"), list):
        raise ValueError("Export profiles must be a list")
    ids = {str(m["id"]) for m in movies}
    if not isinstance(payload.get("catalogIds"), list) or set(map(str, payload["catalogIds"])) != ids:
        raise ValueError("Export catalogIds must match this catalog exactly")
    profiles, seen = [], set()
    missing_times = deleted_entries = sample_profiles = 0
    for profile in payload["profiles"]:
        if not isinstance(profile, dict):
            raise ValueError("Each profile must be an object")
        kind = profile.get("kind", "entered")
        if kind not in ("entered", "sample"):
            raise ValueError("Profile kind must be entered or sample")
        # Sample records never enter human support, chronological folds or the
        # popularity baseline. Inspect provenance before ids, ratings or dates.
        if kind == "sample":
            sample_profiles += 1
            continue
        if not isinstance(profile.get("id"), str):
            raise ValueError("Each profile needs a string id")
        if profile["id"] in seen:
            raise ValueError("Duplicate profile ids; merge exports before evaluation")
        seen.add(profile["id"])
        ratings, times = profile.get("ratings"), profile.get("times", {})
        if not isinstance(ratings, dict) or not isinstance(times, dict):
            raise ValueError("Profile ratings and times must be objects")
        events = []
        for item, rating in ratings.items():
            if item not in ids or isinstance(rating, bool) or not isinstance(rating, int) or not 1 <= rating <= 5:
                raise ValueError("Unknown catalog id or rating outside integer 1..5")
            event_time = timestamp(times.get(item))
            missing_times += event_time is None
            events.append({"item": item, "rating": rating, "time": event_time})
        # A timestamp with no rating is a deletion tombstone, not an observation.
        deleted_entries += sum(item in ids and item not in ratings for item in times)
        profiles.append({"id": profile["id"], "events": events})
    return profiles, {"imported_profile_count": len(payload["profiles"]),
                      "profile_count": len(profiles),
                      "sample_profile_count": sample_profiles,
                      "sample_profiles_excluded": True,
                      "nonempty_profiles": sum(bool(p["events"]) for p in profiles),
                      "observed_rating_count": sum(len(p["events"]) for p in profiles),
                      "ratings_without_timezone_aware_timestamp": missing_times,
                      "deletion_tombstones_ignored": deleted_entries,
                      "profile_rating_counts": dict(collections.Counter(len(p["events"]) for p in profiles))}


def genre_set(movie):
    return {g.strip().casefold() for g in movie["genres"] if isinstance(g, str) and g.strip()}


def similarity(first, second, method):
    overlap = len(first & second)
    if method == "signed_cosine":
        denominator = math.sqrt(len(first) * len(second))
    elif method == "signed_jaccard":
        denominator = len(first | second)
    else:
        raise ValueError("Unknown similarity")
    return overlap / denominator if denominator else 0.0


def rank_content(movies, ratings, method):
    genres = {str(m["id"]): genre_set(m) for m in movies}
    preferences = [(item, rating - 3) for item, rating in ratings.items() if rating != 3]
    if not preferences:
        return []
    denominator = sum(abs(weight) for _item, weight in preferences)
    scores = {str(m["id"]): sum(weight * similarity(genres[str(m["id"])], genres[item], method)
                                 for item, weight in preferences) / denominator
              for m in movies if str(m["id"]) not in ratings}
    return sorted(scores, key=lambda item: (-scores[item], item))


def rank_popularity(movies, seen, training_events):
    # Popularity=count of training likes>=4; training mean then id break ties.
    counts = collections.Counter(e["item"] for e in training_events if e["rating"] >= 4)
    totals, supports = collections.Counter(), collections.Counter()
    for event in training_events:
        totals[event["item"]] += event["rating"]
        supports[event["item"]] += 1
    candidates = [str(m["id"]) for m in movies if str(m["id"]) not in seen]
    return sorted(candidates, key=lambda item: (-counts[item],
                  -(totals[item] / supports[item] if supports[item] else 0.0), item))


def evaluate(movies, profiles, k=3):
    all_events = [e for p in profiles for e in p["events"] if e["time"] is not None]
    rows, skip_counts, eligible_profiles = [], collections.Counter(), 0
    for profile in profiles:
        if any(e["time"] is None for e in profile["events"]):
            skip_counts["incomplete_timestamps"] += 1
            continue
        ordered = sorted(profile["events"], key=lambda e: (e["time"], e["item"]))
        eligible = [(e, [prior for prior in ordered if prior["time"] < e["time"]])
                    for e in ordered if e["rating"] >= 4]
        eligible = [(e, prior) for e, prior in eligible if len(prior) >= 3]
        if not eligible:
            skip_counts["no_liked_holdout_after_three_earlier_ratings"] += 1
            continue
        holdout, earlier = eligible[-1]
        ratings = {e["item"]: e["rating"] for e in earlier}
        candidates = {str(m["id"]) for m in movies} - set(ratings)
        if holdout["item"] not in candidates:
            raise AssertionError("Holdout leaked into seen candidates")
        # Every fold gets its own temporal baseline; future observations from
        # all participants, including the target, are unavailable to every fit.
        training_events = [e for e in all_events if e["time"] < holdout["time"]]
        eligible_profiles += 1
        for method in METHODS:
            ranked = (rank_popularity(movies, set(ratings), training_events) if method == "training_popularity"
                      else rank_content(movies, ratings, method))
            top = ranked[:k]
            hit = int(holdout["item"] in top)
            rows.append({"fold": eligible_profiles, "method": method,
                         "training_rating_count": len(earlier), "candidate_count": len(candidates),
                         "recommendation_count": len(top), "hit_at_3": hit,
                         "precision_at_3": hit / k,
                         "baseline_training_events": len(training_events) if method == "training_popularity" else None})
    metrics = {}
    for method in METHODS:
        data = [row for row in rows if row["method"] == method]
        metrics[method] = {
            "precision_at_3": sum(r["precision_at_3"] for r in data) / len(data) if data else None,
            "hit_rate_at_3": sum(r["hit_at_3"] for r in data) / len(data) if data else None,
            "eligible_profiles": len(data),
            "mean_candidate_count": sum(r["candidate_count"] for r in data) / len(data) if data else None,
            "folds_with_fewer_than_three_candidates": sum(r["candidate_count"] < 3 for r in data)}
    return {"status": "evaluated_provided_ratings" if eligible_profiles else "pending_real_eligible_ratings",
            "eligible_profiles": eligible_profiles, "skipped_profiles": dict(skip_counts), "methods": metrics}, rows


def run(catalog_path, friends_path, output):
    movies = read_catalog(catalog_path)
    if friends_path:
        profiles, support = read_profiles(friends_path, movies)
    else:
        profiles, support = [], {"imported_profile_count": 0, "profile_count": 0,
                                 "sample_profile_count": 0, "sample_profiles_excluded": True,
                                 "nonempty_profiles": 0, "observed_rating_count": 0,
                                 "ratings_without_timezone_aware_timestamp": 0,
                                 "deletion_tombstones_ignored": 0, "profile_rating_counts": {}}
    metrics, rows = evaluate(movies, profiles)
    result = {"generated_utc": dt.datetime.now(dt.timezone.utc).isoformat(), "status": metrics["status"],
              "catalog_size": len(movies), "catalog_sha256": sha256(catalog_path),
              "friends_export_provided": friends_path is not None,
              "friends_export_sha256": sha256(friends_path) if friends_path else None,
              "support": support, "evaluation": metrics,
              "protocol": {
                  "k": 3, "relevant_rating_minimum": 4, "minimum_earlier_ratings": 3,
                  "sample_profiles": "kind=sample is excluded before reading profile data; kind=entered or missing legacy kind is eligible input; unknown kind is rejected.",
                  "split": "One latest eligible liked item per participant; strictly earlier timestamps only.",
                  "profile": "All participant ratings strictly before heldout timestamp; missing timestamp excludes profile.",
                  "candidates": "All catalog movies not rated in that training profile, including heldout movie.",
                  "baseline": "Per fold, count likes>=4 from all participant ratings strictly before holdout time; tie by training mean then catalog id.",
                  "signed_content": "sum((rating-3)*similarity(candidate,rated))/sum(abs(rating-3)); all rated items excluded; neutral-only gives no recommendations.",
                  "precision": "hit/3, even with fewer than3 candidates; one relevant holdout limits Precision@3 to1/3.",
                  "hit_rate": "Fraction of eligible participants with heldout liked movie in top3.",
                  "raw_ratings_published": False},
              "limitations": [
                  "No participant observations generated or inferred from film certificates, previous illustrative profiles or MovieLens.",
                  "Sample profiles never count as human observations or baseline training; entered provenance is a supplied label, not independent verification.",
                  "Pending status and null metrics mean that no accuracy estimate is available.",
                  "Small convenience catalog and small participant group do not establish population accuracy.",
                  "Entry timestamps record when ratings were saved, not necessarily movie viewing dates.",
                  "Edits retain only the exported latest value/time, so this is not a full historical event replay.",
                  "After14 training ratings only one candidate remains; this makes retrieval easier and is reported.",
                  "Silhouette, genre coverage, correctness tests and runtime are separate from recommendation quality.",
                  "Raw participant ids, aliases, item ratings and timestamps are omitted from public evaluation outputs."]}
    output.mkdir(parents=True, exist_ok=True)
    (output / "evaluation_results.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    fields = ["fold", "method", "training_rating_count", "candidate_count", "recommendation_count",
              "hit_at_3", "precision_at_3", "baseline_training_events"]
    with (output / "evaluation_folds.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=PROJECT / "site/catalog.js")
    parser.add_argument("--friends", type=Path, help="Genuine application JSON export; never auto-generated")
    parser.add_argument("--output", type=Path, default=HERE)
    args = parser.parse_args()
    result = run(args.catalog, args.friends, args.output)
    print(json.dumps({"status": result["status"], "support": result["support"],
                      "evaluation": result["evaluation"]}, indent=2))


if __name__ == "__main__":
    main()
