"""Isolated artificial unit fixtures only; never treated as participant results."""
import json
from pathlib import Path
import tempfile
import unittest

import evaluate


class EvaluationProtocolTests(unittest.TestCase):
    def setUp(self):
        self.movies = [{"id": str(i), "title": f"Test item{i}", "genres": ["test"]} for i in range(1, 7)]

    @staticmethod
    def event(item, rating, time):
        return {"item": str(item), "rating": rating, "time": time}

    def test_empty_is_pending_and_null(self):
        result, rows = evaluate.evaluate(self.movies, [])
        self.assertEqual(result["status"], "pending_real_eligible_ratings")
        self.assertEqual(rows, [])
        self.assertTrue(all(m["precision_at_3"] is None for m in result["methods"].values()))

    def test_popularity_cannot_see_other_participants_future(self):
        target = {"id": "test-target", "events": [self.event(1, 4, 1), self.event(2, 1, 2),
                  self.event(3, 3, 3), self.event(4, 5, 4)]}
        future = {"id": "test-future", "events": [self.event(4, 5, 10), self.event(5, 5, 11)]}
        _result, rows = evaluate.evaluate(self.movies, [target, future])
        baseline = next(row for row in rows if row["method"] == "training_popularity")
        self.assertEqual(baseline["baseline_training_events"], 3)
        self.assertEqual(baseline["training_rating_count"], 3)
        self.assertEqual(baseline["candidate_count"], 3)
        self.assertAlmostEqual(baseline["precision_at_3"], 1 / 3)

    def test_equal_timestamps_are_not_prior(self):
        profile = {"id": "test-tie", "events": [self.event(1, 4, 1), self.event(2, 1, 2),
                   self.event(3, 3, 4), self.event(4, 5, 4)]}
        result, rows = evaluate.evaluate(self.movies, [profile])
        self.assertEqual(result["eligible_profiles"], 0)
        self.assertEqual(rows, [])

    def test_missing_timestamp_excludes_ambiguous_profile(self):
        profile = {"id": "test-missing", "events": [self.event(1, 4, None), self.event(2, 1, 2),
                   self.event(3, 3, 3), self.event(4, 5, 4)]}
        result, rows = evaluate.evaluate(self.movies, [profile])
        self.assertEqual(result["skipped_profiles"]["incomplete_timestamps"], 1)
        self.assertEqual(rows, [])

    def test_signed_negative_neutral_seen_and_no_fake_neutral_recommendations(self):
        self.movies[1]["genres"] = ["other"]
        self.movies[3]["genres"] = ["other"]
        ranked = evaluate.rank_content(self.movies, {"1": 5, "2": 1, "3": 3}, "signed_cosine")
        self.assertNotIn("1", ranked)
        self.assertNotIn("2", ranked)
        self.assertNotIn("3", ranked)
        self.assertEqual(ranked[-1], "4")
        self.assertEqual(evaluate.rank_content(self.movies, {"1": 3}, "signed_jaccard"), [])

    def test_tombstones_are_not_ratings_and_invalid_values_rejected(self):
        payload = {"schema": "movie-picker-ratings-v1", "version": 1,
                   "catalogIds": [m["id"] for m in self.movies],
                   "profiles": [{"id": "unit-fixture-only", "alias": "Test", "ratings": {"1": 4},
                                 "times": {"1": "2026-01-01T10:00:00Z", "2": "2026-01-01T11:00:00Z"}}]}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "unit-fixture-only.json"
            path.write_text(json.dumps(payload), encoding="utf-8")
            profiles, support = evaluate.read_profiles(path, self.movies)
            self.assertEqual(support["deletion_tombstones_ignored"], 1)
            self.assertEqual(len(profiles[0]["events"]), 1)
            payload["profiles"][0]["ratings"]["1"] = True
            path.write_text(json.dumps(payload), encoding="utf-8")
            with self.assertRaises(ValueError):
                evaluate.read_profiles(path, self.movies)

    def test_timezone_is_mandatory(self):
        self.assertIsNone(evaluate.timestamp("2026-01-01T10:00:00"))
        self.assertEqual(evaluate.timestamp("2026-01-01T10:00:00Z"),
                         evaluate.timestamp("2026-01-01T11:00:00+01:00"))

    def test_150_sample_ratings_leave_human_results_pending(self):
        # Generic fixtures only, kept in a temporary directory. They must never
        # become participant observations or checked-in recommendation results.
        movies = [{"id": str(i), "title": f"Fixture item {i}", "genres": ["test"]}
                  for i in range(1, 16)]
        profiles = [{"id": f"fixture-{p}", "alias": f"Fixture {p}", "kind": "sample",
                     "ratings": {str(i): 5 for i in range(1, 16)},
                     "times": {str(i): f"2026-01-01T10:{i:02d}:00Z" for i in range(1, 16)}}
                    for p in range(10)]
        self.assertEqual(sum(len(p["ratings"]) for p in profiles), 150)
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            catalog = folder / "catalog.js"
            catalog.write_text("window.MOVIES = " + json.dumps(movies) + ";", encoding="utf-8")
            exported = folder / "samples-only.json"
            exported.write_text(json.dumps({"schema": "movie-picker-ratings-v1", "version": 1,
                                           "catalogIds": [m["id"] for m in movies],
                                           "profiles": profiles}), encoding="utf-8")
            result = evaluate.run(catalog, exported, folder / "output")
            self.assertEqual(result["support"]["sample_profile_count"], 10)
            self.assertTrue(result["support"]["sample_profiles_excluded"])
            self.assertEqual(result["support"]["imported_profile_count"], 10)
            self.assertEqual(result["support"]["profile_count"], 0)
            self.assertEqual(result["support"]["observed_rating_count"], 0)
            self.assertEqual(result["evaluation"]["eligible_profiles"], 0)
            self.assertEqual(result["status"], "pending_real_eligible_ratings")
            self.assertTrue(all(m["precision_at_3"] is None and m["hit_rate_at_3"] is None
                                for m in result["evaluation"]["methods"].values()))
            self.assertEqual(len((folder / "output/evaluation_folds.csv").read_text().splitlines()), 1)

    def test_sample_is_skipped_before_profile_data_and_unknown_kind_rejected(self):
        payload = {"schema": "movie-picker-ratings-v1", "version": 1,
                   "catalogIds": [m["id"] for m in self.movies],
                   "profiles": [{"kind": "sample", "ratings": "not observations"}]}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "fixture.json"
            path.write_text(json.dumps(payload), encoding="utf-8")
            profiles, support = evaluate.read_profiles(path, self.movies)
            self.assertEqual(profiles, [])
            self.assertEqual(support["sample_profile_count"], 1)
            payload["profiles"][0]["kind"] = "unrecognized"
            path.write_text(json.dumps(payload), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "kind"):
                evaluate.read_profiles(path, self.movies)

    def test_entered_and_legacy_profiles_remain_observations_samples_cannot_train_baseline(self):
        payload = {"schema": "movie-picker-ratings-v1", "version": 1,
                   "catalogIds": [m["id"] for m in self.movies],
                   "profiles": [
                       {"id": "fixture-entered", "kind": "entered", "ratings": {"1": 4, "2": 1, "3": 3, "4": 5},
                        "times": {str(i): f"2026-01-01T10:0{i}:00Z" for i in range(1, 5)}},
                       {"id": "fixture-legacy", "ratings": {}, "times": {}},
                       {"id": "fixture-sample", "kind": "sample", "ratings": {"4": 5},
                        "times": {"4": "2026-01-01T09:00:00Z"}}]}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "fixture.json"
            path.write_text(json.dumps(payload), encoding="utf-8")
            profiles, support = evaluate.read_profiles(path, self.movies)
            result, rows = evaluate.evaluate(self.movies, profiles)
            self.assertEqual(support["profile_count"], 2)
            self.assertEqual(support["observed_rating_count"], 4)
            self.assertEqual(support["sample_profile_count"], 1)
            self.assertEqual(result["eligible_profiles"], 1)
            baseline = next(row for row in rows if row["method"] == "training_popularity")
            self.assertEqual(baseline["baseline_training_events"], 3)


if __name__ == "__main__":
    unittest.main()
