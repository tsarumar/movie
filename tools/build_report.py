"""Build the plain student report and instructions from checked project evidence.

Run with Python and ReportLab from any working directory. This script reads the
catalog/analysis artifacts and writes only the project documentation. It does not
generate participant ratings, submit assignments or publish the application.
"""
from __future__ import annotations

import csv
import json
import re
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "site" / "documents"
DATE = "7 December 2026"
COURSE = "https://cez.wi.pb.edu.pl/course/view.php?id=313"
LINKS = {
    "description": "https://cez.wi.pb.edu.pl/mod/page/view.php?id=15875",
    "declaration": "https://cez.wi.pb.edu.pl/mod/assign/view.php?id=23492",
    "dataset": "https://cez.wi.pb.edu.pl/mod/assign/view.php?id=23258",
    "final": "https://cez.wi.pb.edu.pl/mod/assign/view.php?id=15874",
    "data": "https://www.kaggle.com/datasets/shivamb/netflix-shows",
}


def load_evidence():
    clustering = json.loads((ROOT / "analysis" / "clustering.json").read_text(encoding="utf-8"))
    evaluation = json.loads((ROOT / "analysis" / "evaluation_results.json").read_text(encoding="utf-8"))
    provenance = json.loads((ROOT / "data" / "source.json").read_text(encoding="utf-8"))
    with (ROOT / "data" / "catalog.csv").open(encoding="utf-8", newline="") as f:
        catalog = list(csv.DictReader(f))
    assert len(catalog) == 15
    assert len(clustering["comparisons"]) == 8
    assert clustering["selected"]["algorithm"] == "Average-linkage"
    assert clustering["selected"]["k"] == 5
    assert abs(clustering["selected"]["silhouette"] - 0.47433099474307133) < 1e-12
    assert evaluation["support"]["observed_rating_count"] == 0
    return clustering, evaluation, provenance, catalog


def setup_fonts():
    fonts = Path("C:/Windows/Fonts")
    if all((fonts / name).exists() for name in ("times.ttf", "timesbd.ttf", "timesi.ttf")):
        for name, file in (("StudentTimes", "times.ttf"), ("StudentTimes-Bold", "timesbd.ttf"), ("StudentTimes-Italic", "timesi.ttf")):
            pdfmetrics.registerFont(TTFont(name, str(fonts / file)))
        pdfmetrics.registerFontFamily("StudentTimes", normal="StudentTimes", bold="StudentTimes-Bold", italic="StudentTimes-Italic")
        return "StudentTimes", "StudentTimes-Bold", "StudentTimes-Italic"
    return "Times-Roman", "Times-Bold", "Times-Italic"


def build_pdf(clustering, evaluation, provenance, catalog):
    normal, bold, italic = setup_fonts()
    body = ParagraphStyle("Body", fontName=normal, fontSize=10.5, leading=13.7, spaceAfter=6, textColor=colors.black)
    heading = ParagraphStyle("Heading", parent=body, fontName=bold, fontSize=13.3, leading=16, spaceBefore=9, spaceAfter=6, keepWithNext=True)
    title = ParagraphStyle("Title", parent=body, fontName=bold, fontSize=19, leading=23, alignment=TA_CENTER, spaceAfter=9)
    subtitle = ParagraphStyle("Subtitle", parent=body, fontSize=11, leading=15, alignment=TA_CENTER, spaceAfter=9)
    small = ParagraphStyle("Small", parent=body, fontSize=9.0, leading=11.2, spaceAfter=4)
    cellstyle = ParagraphStyle("Cell", parent=body, fontSize=9.3, leading=11.5, spaceAfter=0)
    code = ParagraphStyle("Code", parent=body, fontName=normal, fontSize=9.6, leading=12.4, leftIndent=12, rightIndent=5, spaceAfter=6)
    story = []

    def p(text, style=body):
        story.append(Paragraph(text, style))

    def h(text):
        p(text, heading)

    def table(headers, rows, widths, fontsize=None):
        style = cellstyle if fontsize is None else ParagraphStyle("CellCustom", parent=cellstyle, fontSize=fontsize, leading=fontsize+2)
        values = [[Paragraph("<b>" + escape(str(v)) + "</b>", style) for v in headers]]
        values += [[Paragraph(escape(str(v)).replace("\n", "<br/>"), style) for v in row] for row in rows]
        item = Table(values, colWidths=widths, repeatRows=1, hAlign="LEFT")
        item.setStyle(TableStyle([
            ("VALIGN", (0,0), (-1,-1), "TOP"),
            ("LINEABOVE", (0,0), (-1,0), 0.7, colors.black),
            ("LINEBELOW", (0,0), (-1,0), 0.6, colors.black),
            ("LINEBELOW", (0,-1), (-1,-1), 0.6, colors.black),
            ("LEFTPADDING", (0,0), (-1,-1), 5), ("RIGHTPADDING", (0,0), (-1,-1), 5),
            ("TOPPADDING", (0,0), (-1,-1), 4), ("BOTTOMPADDING", (0,0), (-1,-1), 4),
        ]))
        story.append(item)
        story.append(Spacer(1,6))

    def link(label, url):
        p('<b>' + escape(label) + ':</b> <link href="' + escape(url) + '" color="black">' + escape(url) + '</link>', small)

    # Page 1: the actual course task, scope and honest completion status.
    p("MOVIE PICKER", title)
    p("Exploration of internet resources - course 313<br/>Project documentation<br/><b>Omar Zid</b><br/>" + DATE, subtitle)
    h("1. Aim and course requirements")
    p("The project is a small Netflix-style internet application: a person browses real film descriptions, rates familiar films, explores groups of similar films and obtains suggestions for unrated films. This is Omar Zid's individual project.")
    table(["Requirement from the live course description", "How it is addressed"], [
        ["Create a very simple application similar to Booking.com, Spotify, Netflix or TripAdvisor.", "A movie-browsing and recommendation application."],
        ["Gather item data, for example images and descriptions, and ask friends to rate 10-15 items.", "15 real film records; original genre illustrations; 1-5 rating form. Genuine friend responses are still pending."],
        ["Decide what to cluster, what to recommend and what data are needed.", "Cluster film genre vectors; recommend unseen films from an individual's ratings."],
        ["Select efficient clustering and recommender algorithms and use them in the code.", "Two clustering algorithms and two similarity methods are implemented and compared; limitations are stated."],
        ["Design an interface to present data and collect interactions.", "Search, genre/group filters, profiles, rating controls and manual import/export."],
        ["Declare group, topic, dataset link and plans; submit a dataset; upload final code and PDF.", "Declaration text, dataset instructions, application source and this PDF. Three Moodle submissions remain to be made."],
    ], [270, 217])
    h("2. Data and current status")
    p("The source is Shivam Bansal's <i>Netflix Movies and TV Shows</i> dataset on Kaggle, declared CC0: Public Domain. The preserved historical CSV has <b>7,787 listings: 5,377 movies and 2,410 shows</b>, with release years 1925-2021. The 15-film convenience selection is varied but is not a representative sample or a current availability check.")
    p("Titles, descriptions, directors, years, duration and genres are real source fields. PG, R and TV-MA are content certificates, not preference scores. The local SVGs are original genre illustrations, not official posters. The source bytes and SHA256 are preserved in data/source.json.")
    p("<b>Collection status: 0 genuine participant profiles and 0 observed ratings in the checked-in evaluation.</b> The application includes a collection form. An optional demonstration dataset contains 15 generic Example profiles and <b>150 algorithmically created sample ratings</b>, clearly labeled as examples. These are not real participant responses or evidence of human accuracy. Software preparation and sample data do not complete the friends' collection requirement.")
    story.append(PageBreak())

    # Page 2: precise executed clustering results, all 8 candidates.
    h("3. Features and clustering method")
    p("Only the genres enter the models. The code trims and lowercases genre names, removes duplicate names, makes a sorted vocabulary of 10 genres and encodes presence as 1 and absence as 0. Each vector is divided by its Euclidean length. Descriptions, dates, titles, certificates and participant ratings do not enter these feature vectors.")
    table(["Feature indices 1-5", "Feature indices 6-10"], [[
        "1. Action & Adventure\n2. Children & Family Movies\n3. Classic Movies\n4. Comedies\n5. Cult Movies",
        "6. Dramas\n7. Horror Movies\n8. International Movies\n9. Sci-Fi & Fantasy\n10. Thrillers"
    ]], [243.5,243.5])
    p("<b>K-means</b> uses Euclidean distances and arithmetic mean centres. For each k, 12 fixed-seed K-means++ starts are run, with a maximum of 100 iterations per start; the smallest within-cluster squared error is retained. <b>Average-linkage</b> starts with separate films and repeatedly joins groups with the smallest mean pairwise Euclidean distance.")
    p("For both methods, k = 2, 3, 4 and 5 are tested on exactly the same features. The selection criterion is mean Euclidean silhouette, not execution time. For a film, a is mean distance to the other members of its own group and b is the smallest mean distance to another group. Singleton and zero-distance cases score zero.")
    p("silhouette = (b - a) / max(a, b); report the average over all 15 films.", code)
    rows=[]
    for r in clustering["comparisons"]:
        selected = r["algorithm"]==clustering["selected"]["algorithm"] and r["k"]==clustering["selected"]["k"]
        rows.append([r["algorithm"] + (" (selected)" if selected else ""), r["k"], f'{r["silhouette"]:.6f}', f'{r["milliseconds"]:.3f}'])
    table(["Method", "k", "Silhouette", "Measured time (ms)"], rows, [190,40,115,142])
    p("<b>Selected result: average-linkage, k = 5, silhouette = 0.474331.</b> Ties within 1e-10 prefer smaller k and then K-means. The selected grouping is reproducible with the fixed input order; cluster names are descriptions of frequent genres, not human-validated labels.")
    p("Both algorithms are fast on this very small catalog. The table records one local Node.js invocation including silhouette computation; timings vary with hardware and load. It does not prove that one method is universally fastest. Silhouette measures separation in this genre space, not whether people like the recommendations.")
    p("Reproduce the tables: <b>node analysis/cluster_report.cjs</b>. Detailed vectors, memberships, distances and comparisons are retained in the analysis folder.")
    story.append(PageBreak())

    # Page 3: groups and interpretable recommendation calculation.
    h("4. Selected film groups")
    group_rows=[]
    for group in clustering["selected"]["groups"]:
        group_rows.append([str(group["id"]+1) + ". " + group["name"], "; ".join(group["titles"])])
    table(["Group (displayed here as 1-5)", "Films"], group_rows, [190,297])
    h("5. Recommendation method")
    p("The default recommender uses cosine similarity between normalized genre vectors. For an unseen film c, each rated film i contributes according to its rating r_i minus the neutral value 3. Ratings above 3 add evidence and ratings below 3 subtract evidence. Neutral ratings contribute no weight, but all rated films are excluded from suggestions.")
    p("score(c) = sum_i [(r_i - 3) x similarity(c, i)] / sum_i |r_i - 3|", code)
    p("The result lies between -1 and 1 and is a <b>genre preference match</b>. It is not a predicted 1-5 star rating, a probability or a measured satisfaction score. With no valid non-neutral ratings, the interface asks the person to rate films instead of inventing recommendations. Conflicting likes and dislikes can cancel; zero overlap can also give zero.")
    p("Jaccard is an implemented comparison method: the number of shared genres divided by the number in their union. It uses the same signed rating formula. Cosine is the default because its calculation and explanations are easy to inspect. There are no genuine participant observations to establish that it is more accurate than Jaccard.")
    h("6. Worked arithmetic example")
    p("This example is arithmetic only, <b>not a friend's response or an evaluation dataset</b>. Inception has Action & Adventure, Sci-Fi & Fantasy and Thrillers. The Matrix has Action & Adventure and Sci-Fi & Fantasy: two shared genres, with three and two present features respectively.")
    p("cosine = 2 / (sqrt(3) x sqrt(2)) = 0.8164966\n<br/>Jaccard = 2 / 3 = 0.6666667\n<br/>If Inception alone were rated 5:\n<br/>score(Matrix) = [(5 - 3) x 0.8164966] / |5 - 3| = 0.8164966", code)
    p("The difference reflects two similarity definitions, not proof of enjoyment. The calculation uses actual catalog genres and agrees with the engine's hand-checked output. The same films may share genres without sharing tone, plot quality or a viewer's interests.")
    story.append(PageBreak())

    # Page 4: from-zero operation and honest collection protocol.
    h("7. Implementation and ordinary use")
    p("The application is plain HTML, CSS and JavaScript. Open <b>site/index.html</b> in a modern browser, or use the published project link if supplied. No account, Python installation or server is needed to browse, rate or calculate suggestions. The browser runs catalog.js, engine.js and app.js locally.")
    p("<b>Movies:</b> search by title/description, filter by genre or computed group, and rate films. <b>For you:</b> shows up to five unrated films with an explanation and a cosine/Jaccard selector. <b>Collect ratings:</b> handles profiles and exports. <b>Project &amp; steps:</b> gives the demonstration order, calculations and report link.")
    h("8. Genuine friends' ratings: collection still to do")
    p("1. Ask each friend to choose a code such as F01. Create a different profile for each person. Use aliases rather than contact details; agree on sharing their answers with Omar for the course project.")
    p("2. Each friend rates <b>10 films they have actually seen</b> from the 15-item catalog, using 1 = disliked a lot, 2 = disliked, 3 = neutral, 4 = liked and 5 = loved. Leave unseen films blank. Do not invent ten answers for someone who knows fewer films; record the shortfall and ask the teacher or expand the catalog if necessary.")
    p("3. Press <b>Save this profile</b>. On another computer the friend sends that downloaded JSON file to Omar manually. There is no automatic server collection. If downloads are blocked, the expandable backup section provides copyable text; copy the entire backup and use the paste-import box.")
    p("4. Omar uses <b>Import ratings</b> or the text importer to combine genuine files. Save the whole collection as JSON and export <b>Save dataset CSV</b>. Check profile counts and inspect a few answers. A count of ten does not prove who supplied them.")
    p("5. Before leaving a shared PC, keep the exported files somewhere safe. Browser localStorage is per browser/computer and can be cleared or blocked. Do not publish identifiable responses without agreement. Private evaluation input can stay under analysis/local_data.")
    table(["CSV field", "Meaning"], [
        ["profile_id / profile_code", "Internal profile identifier / alias such as F01; not independently verified identity."],
        ["movie_id / title", "Source show_id / real catalog title."],
        ["rating / rated_at", "Genuine integer 1-5 answer / saved-entry timestamp. A blank film is not a zero rating."],
    ], [155,332])
    h("9. Checks completed and limits of testing")
    p("Verification completed: <b>12 engine tests and 10 evaluator tests passed</b>. They check calculations, deterministic grouping, missing/neutral/malformed ratings, exclusions, dislike penalties, temporal leakage and pending evaluation. The evaluator explicitly excludes sample profiles, including all 150 demonstration ratings. Artificial fixtures and samples are not participant evidence.")
    p("Commands: <b>node --test tests/engine.test.cjs</b><br/><b>python -m unittest discover -s analysis -p \"test_evaluate.py\" -v</b>", small)
    p("Browser checking is recorded separately. This report does not turn the algorithm checks into a claim that every browser interaction or genuine-user outcome has already passed.")
    story.append(PageBreak())

    # Page 5: exact implemented evaluation, truthful pending state and submissions.
    h("10. Evaluation plan and current evidence")
    p("analysis/evaluate.py reads the application's genuine collection JSON. For each eligible person, it withholds the latest eligible liked film (rating 4 or 5) and requires at least three catalog ratings strictly earlier than its timestamp. Those earlier ratings form the profile; earlier-rated films are excluded from the candidate list. Missing or timezone-ambiguous timestamps exclude a profile.")
    p("Signed cosine and signed Jaccard are compared with a non-personalized popularity baseline. For each fold, the baseline counts only likes from all profiles strictly before that fold's holdout time. The heldout answer and future answers cannot enter its counts or tie-breaking means.")
    p("The evaluator reports HitRate@3, Precision@3, eligible profile counts and candidate counts. With one relevant heldout film, Precision@3 = hit/3, so its maximum is 1/3; HitRate@3 is the clearer retrieval measure. Unrated films are not verified dislikes. Entry times describe saving, not when a movie was watched; edits are not a full historical log.")
    table(["Method", "Eligible profiles", "HitRate@3", "Precision@3"], [[
        label, 0, "Not available", "Not available"
    ] for label in ("Signed cosine", "Signed Jaccard", "Training-only popularity")], [185,100,100,102])
    p("Current evaluation_results.json is <b>pending_real_eligible_ratings</b>: 0 profiles, 0 observations and null metrics. Run <b>python analysis/evaluate.py --friends \"path/to/collection.json\"</b> after real collection, then inspect evaluation_results.json and evaluation_folds.csv and update this report. A no-argument run retains an honest pending result.")
    h("11. Limitations and remaining work")
    p("Genre-only features ignore plot detail, acting and individual context. Fifteen convenience-selected films and a few friends cannot establish population accuracy. Rating all 15 leaves no unseen recommendations; after 14 training ratings, a one-item candidate set makes retrieval easier. Clustering quality, execution time, software correctness and human recommendation quality are separate claims.")
    p("Before completion: collect genuine friends' answers, export and inspect the dataset, evaluate if eligible, and update the collection/evaluation section. The live review found <b>no submissions</b> in the three project assignments; this package does not submit anything.")
    p("Submit separately: <b>topic declaration</b> (members, topic, dataset link and both plans); <b>dataset</b> (catalog plus genuine collected ratings and README); <b>final project</b> (code and PDF documentation). The dataset activity supplied no additional descriptive instructions at review.")
    h("12. Sources and assignment links")
    for label,key in (("Course description, module 15875","description"),("Topic declaration, assignment 23492","declaration"),("Dataset, assignment 23258","dataset"),("Final code and PDF, assignment 15874","final"),("Dataset, Shivam Bansal","data")):
        link(label,LINKS[key])
    p("Algorithm definitions: scikit-learn clustering and silhouette documentation: https://scikit-learn.org/stable/modules/clustering.html. Executed project evidence: analysis/clustering.json, cluster_comparisons.csv and evaluation_results.json; metadata provenance: data/source.json. Course requirements were read in the authenticated course on 7 December 2026.",small)

    target=DOCS/"Omar_Zid_Project.pdf"
    def page_footer(canvas, doc):
        canvas.setFont(normal,8.5)
        canvas.setFillColor(colors.black)
        canvas.drawString(54,29,"Omar Zid - Movie Picker - " + DATE)
        canvas.drawRightString(A4[0]-54,29,str(doc.page))
    doc=SimpleDocTemplate(str(target),pagesize=A4,rightMargin=54,leftMargin=54,topMargin=43,bottomMargin=45,
        title="Movie Picker - Omar Zid",author="Omar Zid",subject="Exploration of internet resources, course 313")
    doc.build(story,onFirstPage=page_footer,onLaterPages=page_footer)
    pages=len(PdfReader(str(target)).pages)
    if pages != 5:
        raise RuntimeError(f"Expected 5 report pages; generated {pages}. Inspect and adjust layout.")
    return target,pages


def build_texts(provenance):
    start=f"""OMAR ZID - MOVIE PICKER
START HERE - {DATE}

This is the project for CEZ course 313, Exploration of internet resources.
It is a movie application, not the earlier robotics package.

20-MINUTE PRESENTATION PRACTICE
Open site/practice.html first if you need to understand and present the project.
It works as one file: diagrams, tiny tasks, spoken recall, six rehearsal questions
and a pocket sheet. Its suggested steps total 20 minutes; the timer gives you a
stopping point and a revisit list. It does not record your voice or change your
film ratings. Optional extra questions are outside the timed route.

OPEN IT
1. If this arrived as a ZIP, choose Extract All. Keep the whole folder together.
2. Open site/index.html in Edge, Chrome or Firefox. If it shows code, right-click
   the file, choose Open with, then choose a browser. No installation is needed.
3. Keep this guide and the PDF report handy. The report is in site/documents.

WHAT THE WORDS MEAN
A catalog is the film list. A profile stores one person's answers.
Clustering puts films with similar genres into groups.
A recommendation suggests films that person has not rated yet.

FIVE-MINUTE SHOWCASE
1. Movies: show one film's image, description and genres. Search Inception, then
   clear the search. Choose a group, then return to All groups.
2. Use your own profile. Rate three films you have actually seen, honestly.
   Choose 1-5: 1 disliked a lot, 3 neutral, 5 loved. Leave unseen films blank.
3. For you: show the recommendations and their explanations. Switch Cosine to
   Jaccard and compare. A match score is not a predicted star rating.
4. Collect ratings: show the profile count, Save this profile and Import ratings.
   The site does not send files to Omar: people must share exports manually.
5. Project & steps: show the clustering comparison and the worked calculation.
   The arithmetic example gives The Matrix 0.8165 from a hypothetical Inception 5.
   It is an example, not a collected response. Open the PDF report.

OPTIONAL: TRY SAMPLE DATA
Try sample data loads 15 generic Example profiles with 150 algorithmically
created ratings. It is only for exploring the software. The sample values and
fixed timestamps are not real participants' answers or evidence of accuracy.
Keep the sample label. Use a separate entered profile for genuine answers.

ONE SUGGESTED DAY (ADJUST THE TIMES; THIS IS NOT A COMPLETION GUARANTEE)
09:00-09:30 Open the files; read the task and pages 1-2 of the report.
09:30-10:15 Try search, filters, profiles and honest personal ratings.
10:15-10:30 Break.
10:30-11:15 Read the formula and practice explaining groups and recommendations.
11:15-12:15 Start real friend collection. Each person should rate 10 seen films
            from the 15. Do not guess missing answers to reach the target.
12:15-13:00 Lunch.
13:00-14:00 Continue collection as friends are available; import their files.
14:00-14:30 Save the whole collection and CSV; check the rows and profile counts.
14:30-14:45 Break.
14:45-15:30 If the data are eligible, follow the evaluator README with help and
            update the report. Otherwise record exactly what remains pending.
15:30-16:00 Practice the showcase; prepare the three separate Moodle submissions.
Collection may take longer than one day. The number of friends is not specified
in the visible task: confirm any teacher expectation rather than inventing it.

HOW TO COLLECT GENUINE ANSWERS
Use New profile and a code such as F01 for each friend. They enter their own
answers to 10 seen films, then Save this profile. A friend on another computer
sends that downloaded JSON file to Omar. Omar uses Import ratings and then
Save whole collection and Save dataset CSV. Do not use the same profile for two
people. If downloads are blocked, expand If file downloads are blocked and copy
the entire profile backup text; Omar can paste it into the import box.

BEFORE LEAVING A UNIVERSITY COMPUTER
Save the whole collection, CSV and notes somewhere you can keep. Open the saved
files to check them. Local browser storage is not a server backup and may be
cleared. Do not publish participants' answers or names without their agreement.

CURRENT STATUS AND WHAT STILL HAS TO HAPPEN
The software and real 15-film catalog are prepared. The checked-in genuine
collection is empty: 0 responses. The empty CSV is a template, not completed data.
12 engine checks and 10 evaluator checks passed; that is not human accuracy.
Collect responses, inspect them, evaluate when possible and update the PDF.

THREE SEPARATE MOODLE SUBMISSIONS STILL NEED TO BE MADE
1. Topic declaration: use TOPIC_DECLARATION.txt.
   {LINKS['declaration']}
2. Dataset: catalog.csv + actual exported friends_ratings.csv + DATASET_README.txt.
   Do not submit a header-only file as if friends had answered.
   {LINKS['dataset']}
3. Final project: application code and PDF documentation.
   {LINKS['final']}
This package does not upload or submit anything for you.

IF SOMETHING GOES WRONG
Missing images: extract/copy the complete folder again.
No suggestions: rate a film above or below 3. All-neutral answers give no profile.
All 15 rated: there are no unseen films left; do not make a fake new person.
Import error: use the original complete JSON export for this catalog.
Blocked storage: download a backup before closing the page.
Write the exact problem and ask for help instead of inventing a successful result.
"""
    declaration=f"""PROJECT TOPIC DECLARATION
Exploration of internet resources - CEZ course 313
Prepared {DATE}

Project group
Omar Zid - individual project.

Topic
Movie Picker: a simple Netflix-style application for browsing films, collecting
ratings and recommending films the selected person has not rated.

Dataset link
{LINKS['data']}
Netflix Movies and TV Shows by Shivam Bansal, declared CC0: Public Domain.
The saved historical source has 7,787 listings, including 5,377 movies. This
project uses 15 actual movie records, with descriptions, genres and other
metadata. Original genre illustrations are supplied instead of official posters.

Recommender plan
Collect genuine friends' ratings of 10 seen items from the 15-film list, using
separate aliases and a 1-5 scale. Compare cosine and Jaccard similarity on genre
features. For each unrated film, combine similarities with signed weights
rating-3, so likes add evidence and dislikes subtract it. Exclude all rated films.
Cosine is the default for an interpretable calculation; it is not claimed to be
more accurate before real evaluation. Profiles and files are imported/exported
manually; there are no accounts or automatic server submissions.

Clustering plan
Represent genres by 10 normalized binary features. Compare K-means and
average-linkage clustering for k=2,3,4,5 with the same Euclidean silhouette.
Use the best separated grouping to filter/browse similar films. The executed
catalog comparison selects average-linkage, k=5, silhouette 0.474331.

Evaluation and present status
Compare signed cosine, signed Jaccard and a training-only popularity baseline
using the latest eligible liked movie held out per person. Report actual support,
HitRate@3, Precision@3 and limitations after genuine responses are available.
At preparation there are 0 genuine responses, so no human accuracy is claimed.
The form and code are prepared; collection and Moodle submission remain pending.

Declaration submission page
{LINKS['declaration']}
"""
    readme=f"""DATASET README - MOVIE PICKER
Student: Omar Zid
Prepared: {DATE}

1. SOURCE AND EXACT SNAPSHOT
Netflix Movies and TV Shows by Shivam Bansal:
{LINKS['data']}
Declared license: CC0: Public Domain (Kaggle data card; also referenced by
https://github.com/neondatabase/postgres-sample-dbs/blob/main/README.md).
The earlier course workspace had the CSV and its Kaggle download script. Its
bytes were copied unchanged; no fresh download or exact version number is claimed.
File: data/netflix_titles_source.csv
Rows: 7,787 = 5,377 Movie + 2,410 TV Show; show_id values are unique.
Release years: 1925-2021. Historical catalog; no current availability claim.
SHA256: {provenance['source_snapshot_sha256']}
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
README to {LINKS['dataset']}
Do not present the current header-only template as a completed friend study.
The visible dataset activity supplied no extra description. No Moodle submission
has been performed by generating these files.
"""
    for filename,text in (("START_HERE.txt",start),("TOPIC_DECLARATION.txt",declaration),("DATASET_README.txt",readme)):
        (DOCS/filename).write_text(text,encoding="utf-8")
    (ROOT/"README.txt").write_text("OMAR ZID - COURSE 313 MOVIE PICKER\n\nFirst read site/documents/START_HERE.txt.\nOpen site/index.html in a browser. No account or installation is required.\nThe PDF report is site/documents/Omar_Zid_Project.pdf.\n\nThis project uses real movie metadata. Genuine friend ratings are still pending.\nKeep all files together. Nothing here automatically submits to Moodle.\n",encoding="utf-8")


def main():
    DOCS.mkdir(parents=True,exist_ok=True)
    clustering,evaluation,provenance,catalog=load_evidence()
    build_texts(provenance)
    pdf,pages=build_pdf(clustering,evaluation,provenance,catalog)
    print(json.dumps({"report":str(pdf),"pages":pages,"participant_ratings":evaluation["support"]["observed_rating_count"],"documents":[p.name for p in DOCS.iterdir() if p.is_file()]},indent=2))


if __name__ == "__main__":
    main()
