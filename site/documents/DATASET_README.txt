DATASET README - MOVIE PICKER
Student: Omar Zid
Prepared: 7 December 2026

1. SOURCE AND EXACT SNAPSHOT
Netflix Movies and TV Shows by Shivam Bansal:
https://www.kaggle.com/datasets/shivamb/netflix-shows
Declared license: CC0: Public Domain (Kaggle data card; also referenced by
https://github.com/neondatabase/postgres-sample-dbs/blob/main/README.md).
The earlier course workspace had the CSV and its Kaggle download script. Its
bytes were copied unchanged; no fresh download or exact version number is claimed.
File: data/netflix_titles_source.csv
Rows: 7,787 = 5,377 Movie + 2,410 TV Show; show_id values are unique.
Release years: 1925-2021. Historical catalog; no current availability claim.
SHA256: 7a3aaf076348237cef99e678025d2fed84b9212fddde5c09370e2a10cb9fc143
See data/source.json for provenance, chosen IDs and transformations.

2. SELECTED CATALOG
data/catalog.csv has 15 real movie records. site/catalog.js contains the same
records for the browser. The convenience sample spans action/science fiction,
drama, comedy, family and horror. It is deliberately small, not representative.
Text descriptions are copied from source, not generated. No film reviews,
viewer ratings, live availability or source poster images are implied.

Catalog columns:
id          source show_id, kept unchanged (for example s2980).
title       source title.
genres      source listed_in split into trimmed names; CSV uses | separators.
description source plot description, copied unchanged.
year        source release_year converted to an integer.
duration    source duration text (for example 148 min).
certificate source rating field, such as PG or TV-MA: an AGE CERTIFICATE.
director    source director text.
image       path to a local original SVG genre illustration; not an official poster.
Only the genres enter the implemented clustering and recommendation features.

The unchanged source CSV's other columns are: type, cast, country and date_added;
its original names include show_id, release_year, rating and listed_in. Here
rating means a content certificate, never a person's 1-5 preference answer.

3. FRIENDS' RATINGS - CURRENTLY EMPTY
Genuine collected responses at preparation: 0 profiles, 0 ratings.
data/friends_ratings.csv contains only a header and is a TEMPLATE.
No prior illustrative ratings, guessed answers or public MovieLens data replace
friends. Software-test fixtures are separate and are not participant evidence.
The optional site/examples/sample_ratings.json has 15 generic Example profiles
and 150 algorithmically created demonstration ratings, each marked kind=sample.
It includes no participant names. Its fixed timestamps are fictional. It is
excluded from genuine participant evaluation and must retain its sample label.

Ask each friend to use a code such as F01 and personally rate 10 seen films from
the 15-item list. Values: 1 disliked a lot; 2 disliked; 3 neutral; 4 liked; 5 loved.
Unseen films stay blank. Do not fill blanks to force a target. If someone knows
fewer than 10, record that and ask the teacher or expand the catalog honestly.
Friends manually send exported profile JSON files to Omar, who imports them in
the app and saves the whole collection and dataset CSV. Copy/paste backup text
is available if downloads are blocked. A public site alone collects no responses.

Actual ratings CSV columns after export:
profile_id   generated internal identifier; not verified identity.
profile_code participant alias such as F01; avoid names/contact details.
movie_id     source show_id, matching the catalog.
title        catalog title for inspection.
rating       genuine integer 1-5 answer, not the content certificate.
rated_at     timestamp when the answer was saved; not necessarily viewing date.
The JSON export also has schema, version, exportedAt, catalogIds, profiles,
per-movie rating times and notes. Save it to combine files and run evaluation.

4. EVALUATION AND PRIVACY
analysis/evaluate.py reads the app JSON collection. The checked-in result is
pending_real_eligible_ratings with null metrics and no invented observations.
Follow analysis/EVALUATION_README.txt after real collection; update the report.
Public evaluation outputs contain aggregate/per-fold counts, not raw aliases,
individual answers or timestamps. Keep private inputs under analysis/local_data
and do not publish identifiable responses without participant agreement.

5. DATASET SUBMISSION
Submit the catalog plus the actual exported collected-ratings CSV and this
README to https://cez.wi.pb.edu.pl/mod/assign/view.php?id=23258
Do not present the current header-only template as a completed friend study.
The visible dataset activity supplied no extra description. No Moodle submission
has been performed by generating these files.
