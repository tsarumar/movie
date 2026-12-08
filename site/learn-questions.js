/* Short practice prompts grounded in the delivered Movie Picker project.
   Practice aids, not a complete list of teacher questions or a mastery test. */
window.LEARN_QUESTIONS = [
  {
    id: 'purpose',
    question: 'What does your application do, and how is it like Netflix?',
    shortAnswer: 'It lets someone browse 15 films, rate films they know and get suggestions for unrated films. It also groups similar films. It resembles a small film-selection page; it does not stream movies or check current Netflix availability.',
    why: 'Show browsing, a rating control and For you. Describe the functions that actually exist.',
    keywords: ['browse', 'rate', 'suggest', 'groups']
  },
  {
    id: 'dataset',
    question: 'Where did the film data come from?',
    shortAnswer: 'The source is Shivam Bansal’s historical Netflix dataset on Kaggle, declared CC0. The saved source has 7,787 listings, including 5,377 movies. This project selects 15 real movie records with descriptions and genres. It is not a live catalog.',
    why: 'The exact saved snapshot matters. Its count differs from newer versions; the source link and file hash are recorded.',
    keywords: ['kaggle', 'historical', '15', 'cc0']
  },
  {
    id: 'rating-types',
    question: 'Are the certificates, user ratings and sample ratings the same thing?',
    shortAnswer: 'No. PG or TV-MA is an age certificate. A person’s 1–5 answer is a preference rating. The 150 sample ratings are generated demonstration data, not real responses. They use generic Example profiles and are excluded from human evaluation.',
    why: 'A field called rating in the original dataset must not be mistaken for a viewer’s opinion.',
    keywords: ['certificate', 'preference', 'sample', 'not real']
  },
  {
    id: 'features',
    question: 'What are the 10 features, and why normalize them?',
    shortAnswer: 'They are the 10 genres found in this catalog. A genre starts as 1 if present and 0 if absent. Dividing by the vector’s length makes it length one, so having more genre labels does not simply make the vector larger.',
    why: 'For three present genres, each becomes 1 divided by the square root of 3. Descriptions and images are displayed but are not model features.',
    keywords: ['genres', '1', '0', 'length']
  },
  {
    id: 'clustering-purpose',
    question: 'What is clustering, and how is it different from recommendation?',
    shortAnswer: 'Clustering groups similar films without being given correct group labels. That is unsupervised learning. Recommendation chooses unrated films for one person using that person’s answers. The film groups do not change when a person changes a rating.',
    why: 'Cluster labels drive only the Group filter. Recommendation scores use genre similarities directly, not cluster labels. Both calculations use genres independently.',
    keywords: ['groups', 'similar', 'unsupervised', 'person']
  },
  {
    id: 'two-cluster-methods',
    question: 'How do K-means and average-linkage differ?',
    shortAnswer: 'K-means assigns films to nearby centers, then recalculates those centers as averages. Average-linkage starts with separate films and repeatedly joins the closest groups, using average distances between their members. Both use the same normalized genre features and Euclidean distance here.',
    why: 'A center is a numerical average, not necessarily a real film. Average-linkage compares members across groups.',
    keywords: ['centers', 'average', 'joins', 'distance']
  },
  {
    id: 'cluster-selection',
    question: 'Why did you select five groups and average-linkage?',
    shortAnswer: 'The code compares both methods for 2, 3, 4 and 5 groups: eight results. Average-linkage with five groups has the highest mean silhouette, 0.474331. It was selected for separation in these features, not because it was proven best for viewers.',
    why: 'Times are measured locally and vary by computer. Speed does not decide the selection.',
    keywords: ['five', 'average-linkage', 'silhouette', '0.474331']
  },
  {
    id: 'silhouette',
    question: 'What does silhouette tell you? Is it accuracy?',
    shortAnswer: 'It compares a film’s average distance inside its own group with its nearest other group. The formula is (b−a)/max(a,b), with values from −1 to 1. Higher means better separation. It does not measure whether people enjoy the recommendations.',
    why: 'Values near zero suggest overlapping groups; negative values suggest a film fits another group better. This implementation gives singletons zero.',
    keywords: ['distance', 'separation', 'not accuracy', 'groups']
  },
  {
    id: 'similarity-example',
    question: 'Explain cosine and Jaccard using Inception and The Matrix.',
    shortAnswer: 'They share two genres. Inception has three genres and The Matrix has two. Cosine is 2/(√3×√2), about 0.8165. Jaccard is shared genres divided by their union: 2/3, about 0.6667. These are similarities, not enjoyment probabilities.',
    why: 'The two methods define overlap differently. Neither number is a predicted star rating.',
    keywords: ['two', 'cosine', 'jaccard', 'overlap']
  },
  {
    id: 'preference-formula',
    question: 'How do ratings turn into a recommendation score?',
    shortAnswer: 'For each rated film, multiply its similarity to the candidate by rating minus 3. Add those contributions, then divide by the sum of absolute weights. Likes add evidence and dislikes subtract it. The score is a genre preference match between −1 and 1.',
    why: 'A 5 gives weight +2, a 1 gives −2 and a 3 gives zero. The hypothetical Inception 5 example gives The Matrix 0.8165.',
    keywords: ['similarity', 'minus 3', 'likes', 'dislikes']
  },
  {
    id: 'empty-and-seen',
    question: 'What happens with neutral answers or when every film is rated?',
    shortAnswer: 'No ratings or only 3s give no positive or negative preference, so the app asks for more input. Every rated film is excluded, even a neutral one. If all 15 are rated, there are no unrated films left to recommend.',
    why: 'This is a small catalog limitation, not a reason to invent more people or answers.',
    keywords: ['neutral', 'excluded', 'all 15', 'none']
  },
  {
    id: 'content-collaborative',
    question: 'Is this content-based or collaborative filtering?',
    shortAnswer: 'It is content-based: it compares film genres with one person’s preferences. Collaborative filtering would use patterns in other people’s ratings, such as similar viewers. The app does not claim that its cosine method is collaborative filtering.',
    why: 'The evaluator also has a popularity baseline. Counting likes is not the same as personalized collaborative filtering.',
    keywords: ['content', 'genres', 'other people', 'ratings']
  },
  {
    id: 'weak-suggestions',
    question: 'Why might the app suggest a film someone dislikes?',
    shortAnswer: 'Shared genres do not guarantee shared taste. The model ignores acting, tone and plot detail, and the 15-film selection is small and biased toward the chosen titles. Few or conflicting ratings also give weak evidence. Real feedback is needed to judge usefulness.',
    why: 'More representative films and richer features are possible improvements, but their benefit would need testing.',
    keywords: ['genres', 'taste', 'small', 'feedback']
  },
  {
    id: 'browser-storage',
    question: 'How does the website run, and where are answers saved?',
    shortAnswer: 'HTML structures the page, CSS styles it and JavaScript handles interactions and calculations. It can open offline. Answers stay in that browser’s localStorage; there is no collection server. Export files before leaving a shared computer because its browser storage may be cleared.',
    why: 'Opening the page on another computer does not automatically transfer profiles.',
    keywords: ['html', 'javascript', 'localstorage', 'export']
  },
  {
    id: 'code-location',
    question: 'Where would you show the important code?',
    shortAnswer: 'site/catalog.js contains the 15 film records. site/engine.js contains feature building, clustering, similarities and recommendation scoring. site/app.js connects the controls, profiles, storage and imports. analysis/evaluate.py evaluates eligible participant exports separately.',
    why: 'Point to features, cluster and recommend in engine.js, rather than trying to explain every line.',
    keywords: ['catalog.js', 'engine.js', 'app.js', 'evaluate.py']
  },
  {
    id: 'files-and-kind',
    question: 'Why use JSON and CSV, and what does a profile’s kind mean?',
    shortAnswer: 'JSON preserves profiles, ratings and times for manual import. CSV is a readable ratings table for inspection. A sample kind marks examples; entered marks ordinary input, but does not prove who answered. Keep names private and obtain genuine answers rather than guessing them.',
    why: 'A friend must send the exported file or complete the form locally. The evaluator excludes sample profiles.',
    keywords: ['json', 'csv', 'sample', 'private']
  },
  {
    id: 'tests',
    question: 'What do the completed tests prove?',
    shortAnswer: 'There are 12 engine tests, 10 evaluator tests and 9 sample checks. They check software behavior such as calculations, exclusions and keeping sample data out of human results. Passing tests does not establish that real people like the recommendations.',
    why: 'Separate software correctness, clustering separation and human recommendation quality. They need different evidence.',
    keywords: ['12', '10', '9', 'software']
  },
  {
    id: 'evaluation-split',
    question: 'How would you evaluate recommendations without leaking answers?',
    shortAnswer: 'For each eligible person, hold out the latest eligible liked film, rated 4 or 5. Require three strictly earlier ratings and use only earlier answers for training. Compare cosine, Jaccard and a popularity baseline that also uses only data before that holdout time.',
    why: 'The heldout answer and future answers must not influence the suggestions or baseline. Saved-entry times are not necessarily viewing times.',
    keywords: ['hold out', 'earlier', 'baseline', 'future']
  },
  {
    id: 'ranking-metrics',
    question: 'What are HitRate@3 and Precision@3 in this evaluation?',
    shortAnswer: 'A hit means the withheld liked film appears in the top three. HitRate@3 is the share of eligible people with a hit. Precision@3 is hits divided by three. With one relevant withheld film per person, its maximum here is one third.',
    why: 'Also report how many candidates remain. With only one candidate, finding the withheld film is much easier.',
    keywords: ['top three', 'hit', 'one third', 'candidates']
  },
  {
    id: 'remaining-work',
    question: 'What is complete, and what still needs to happen?',
    shortAnswer: 'The application, real film catalog, report and labeled sample demonstration are prepared. Genuine friend responses remain pending, so human accuracy is unavailable. Collect friends’ own ratings of 10 seen films, inspect and evaluate the exports, update the report and make the three Moodle submissions.',
    why: 'The submissions are topic declaration, collected dataset, then code and PDF. Short practice helps preparation; it does not guarantee mastery or a grade.',
    keywords: ['genuine', 'pending', 'evaluate', 'submissions']
  }
];
