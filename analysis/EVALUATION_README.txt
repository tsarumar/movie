PARTICIPANT RECOMMENDATION EVALUATION

Current state: pending genuine participant ratings. The checked-in result JSON
contains zero observations and null accuracy metrics. The CSV has a header only.
No previous illustrative ratings or MovieLens ratings stand in for friends.

Run from the project folder with Python 3.10 or later (no packages needed):

  python analysis/evaluate.py

After collecting and exporting genuine participant profiles in the application:

  python analysis/evaluate.py --friends "path/to/movie-picker-ratings.json"

The supported format is the application's movie-picker-ratings-v1 JSON export,
version 1, with catalogIds and profiles containing id, ratings and times. Profiles
may also have kind="entered" or kind="sample". All sample profiles are excluded
before their ids, ratings or dates are interpreted. They never enter human support
counts, holdout metrics or popularity training. The result records the imported
profile total, excluded sample_profile_count and remaining profile_count. An export
with only samples therefore has zero observed ratings and null accuracy metrics.
Unknown kind values are rejected. A missing kind is accepted as a legacy entered
profile; the entered label is supplied provenance, not independent verification.
Do not
publish names or raw participant exports without the participants' agreement.
Store any private analysis inputs inside analysis/local_data (ignored by Git).

For each participant, the latest eligible liked movie (4 or 5 stars) is withheld.
At least 3 catalog ratings must be strictly earlier than the withheld timestamp.
All earlier ratings form that participant's preference profile; neutral ratings
are excluded from scoring and all earlier-rated movies are excluded as candidates.
Cosine and Jaccard use the same signed rating formula as the browser application.
The third method is a non-personalized popularity baseline. For each fold it counts
likes from all supplied profiles strictly before that fold's holdout timestamp;
future and heldout observations cannot enter its counts or tie-breaking means.

Precision@3 is hits/3. There is only one relevant heldout item, so its maximum is
1/3, and HitRate@3 is also reported as a clearer retrieval measure. Candidate counts
are recorded: with 14 earlier ratings in a 15-item catalog only one candidate is
left, which makes the experiment easier and limits interpretation. Profiles with
missing or timezone-ambiguous timestamps are excluded. Export times describe entry
time, not necessarily movie viewing time; edits are not a full historical log.

Outputs: evaluation_results.json and evaluation_folds.csv. They contain aggregate
support, settings and per-fold outcome counts, without participant ids, aliases,
individual item ratings or timestamps. With no valid observations, metrics stay
null; accuracy is never inferred from genre coverage, silhouette or speed.

Verification (artificial fixtures isolated from participant data/results):

  python -m unittest discover -s analysis -p "test_evaluate.py" -v

Tests cover empty data, future-rating leakage into the popularity baseline,
equal timestamps, incomplete dates, deletion markers, invalid ratings, timezone
equivalence, neutral-only profiles and exclusion of already-rated movies. Additional
tests prove that 150 sample ratings yield zero human observations and null metrics,
that samples are skipped before profile data, that unknown kinds are rejected,
and that entered/legacy observations remain usable without sample baseline leakage.
