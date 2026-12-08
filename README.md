# Movie Picker

Student project by Omar Zid for Exploration of internet resources (CEZ course 313).

Open `site/index.html` in a browser. No installation, account, API key or server is needed. The hosted version is intended for sharing the form; ratings stay in each browser and are combined through exported files or pasted backups.

For presentation preparation, open `site/practice.html`: a self-contained 20-minute learning ladder with diagrams, small exercises, spoken recall, six rehearsal questions and an optional pocket sheet. It works without installing anything and keeps learning progress separate from film ratings. Source files are `learn.html`, `learn.css`, `learn.js`, `learn-content.js`, `learn-visuals.js` and `learn-questions.js`; `python tools/build_practice.py` rebuilds the single-file version.

The application has 15 real movie records, original SVG illustrations, search, genre and cluster filters, 1–5 ratings, cosine and Jaccard recommendations, separate participant profiles, notes, JSON import/export and CSV export.

The saved Netflix metadata snapshot has 7,787 listings, including 5,377 movies. The selected catalogue has 15 records. Source and declared CC0 terms: [Shivam Bansal's Netflix dataset](https://www.kaggle.com/datasets/shivamb/netflix-shows). This is historical metadata, not current streaming availability. `data/source.json` records exact hashes, transformations and provenance.

Clustering compares deterministic K-means and average linkage for k=2–5 using normalized binary genre vectors and Euclidean silhouette. The selected result is average linkage, k=5, silhouette 0.474331. Recommendations rank unseen films using `sum((rating-3)*similarity)/sum(abs(rating-3))`. These are preference scores, not predicted stars. Human accuracy has not been established.

Genuine friends' ratings are still to be collected. The distributed `data/friends_ratings.csv` has headers only. Collect ratings has an optional **Try sample data** button with 15 example profiles and 150 generated ratings. These are marked as samples throughout the app, excluded from the friends CSV and human evaluation, and can be removed with one button. They never count as participant data. Ask friends to rate 10–15 films they know and export their responses. Keep personal response files outside public Git history, for example in ignored `data/private/` or `analysis/local_data/`.

Start with `site/documents/START_HERE.txt`. The PDF report, topic declaration and dataset instructions are beside it. The course has three separate submissions: topic declaration, collected dataset, and final code with PDF. This repository does not establish that anything was submitted to Moodle.

Optional developer checks:

```
node --test tests/engine.test.cjs
node analysis/cluster_report.cjs
python -m unittest discover -s analysis -p test_evaluate.py -v
python analysis/evaluate.py --friends data/private/collection.json
```

The browser application uses only local files and standard JavaScript. Node is needed only for development checks. Python 3.10+ without extra packages runs the participant evaluator. Regenerating the PDF uses ReportLab; it is unnecessary for normal use.

The website's download contains the source, catalogue and documentation. Actual participant responses are kept separate. Save your profile or whole collection before leaving a shared university computer. The copy/paste backup under Collect ratings also works when downloads are blocked.
