/* MovieEngine: deterministic genre-based clustering and recommendation.
 * No user ratings enter clustering. Scores are preferences, not star forecasts.
 */
(function (root, factory) {
  'use strict';
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.MovieEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EPS = 1e-10;
  const clock = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
  const sum = values => values.reduce((total, value) => total + value, 0);
  const compareText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const canonicalGenres = movie => [...new Set(movie.genres
    .filter(value => typeof value === 'string')
    .map(value => value.trim().toLowerCase()).filter(Boolean))].sort(compareText);

  function validateMovies(movies) {
    if (!Array.isArray(movies)) throw new TypeError('Movies must be an array.');
    const ids = new Set();
    movies.forEach(movie => {
      if (!movie || !['string', 'number'].includes(typeof movie.id) ||
          String(movie.id).trim() === '' ||
          typeof movie.id === 'number' && !Number.isFinite(movie.id) ||
          !Array.isArray(movie.genres)) {
        throw new TypeError('Each movie needs a unique id and a genres array.');
      }
      const key = String(movie.id);
      if (ids.has(key)) throw new TypeError('Movie ids must be unique.');
      ids.add(key);
    });
  }

  function features(movies) {
    validateMovies(movies);
    const genres = movies.map(canonicalGenres);
    const names = [...new Set(genres.flat())].sort(compareText);
    const vectors = genres.map(items => {
      const present = new Set(items);
      const norm = Math.sqrt(present.size) || 1;
      return names.map(name => present.has(name) ? 1 / norm : 0);
    });
    return { vectors, names };
  }

  function cosine(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0;
    if (!a.every(Number.isFinite) || !b.every(Number.isFinite)) return 0;
    const denominator = Math.sqrt(sum(a.map(value => value * value)) *
      sum(b.map(value => value * value)));
    return denominator ? Math.max(-1, Math.min(1,
      sum(a.map((value, i) => value * b[i])) / denominator)) : 0;
  }

  function jaccard(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return 0;
    // Genre arrays are sets; numeric arrays are binary-presence vectors.
    const toSet = values => values.every(value => typeof value === 'number')
      ? new Set(values.map((value, i) => value > 0 ? i : null).filter(i => i !== null))
      : new Set(values.filter(value => typeof value === 'string')
        .map(value => value.trim().toLowerCase()).filter(Boolean));
    const left = toSet(a), right = toSet(b);
    const union = new Set([...left, ...right]).size;
    return union ? [...left].filter(value => right.has(value)).length / union : 0;
  }

  const distanceSquared = (a, b) => sum(a.map((value, i) => (value - b[i]) ** 2));
  const distances = vectors => vectors.map(a => vectors.map(b => Math.sqrt(distanceSquared(a, b))));

  function silhouette(vectors, labels) {
    if (!Array.isArray(vectors) || !Array.isArray(labels) || vectors.length !== labels.length) {
      throw new TypeError('Vectors and labels need equal lengths.');
    }
    const groups = new Map();
    labels.forEach((label, i) => {
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(i);
    });
    if (groups.size < 2 || groups.size >= vectors.length) return 0;
    const matrix = distances(vectors);
    const scores = vectors.map((_, i) => {
      const own = groups.get(labels[i]);
      if (own.length === 1) return 0; // Standard singleton convention.
      const a = sum(own.filter(j => j !== i).map(j => matrix[i][j])) / (own.length - 1);
      const b = Math.min(...[...groups.entries()].filter(([label]) => label !== labels[i])
        .map(([, members]) => sum(members.map(j => matrix[i][j])) / members.length));
      return Math.max(a, b) > EPS ? (b - a) / Math.max(a, b) : 0;
    });
    return sum(scores) / scores.length;
  }

  function normalizeLabels(labels) {
    const mapping = new Map();
    return labels.map(label => {
      if (!mapping.has(label)) mapping.set(label, mapping.size);
      return mapping.get(label);
    });
  }

  function randomGenerator(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function initialCenters(vectors, k, seed) {
    const random = randomGenerator(seed);
    const centers = [vectors[Math.floor(random() * vectors.length)].slice()];
    while (centers.length < k) {
      const weights = vectors.map(vector => Math.min(...centers.map(center => distanceSquared(vector, center))));
      const total = sum(weights);
      let choice = 0, target = random() * total;
      for (let i = 0; i < weights.length; i++) {
        target -= weights[i];
        if (target < 0) { choice = i; break; }
      }
      centers.push(vectors[choice].slice());
    }
    return centers;
  }

  function kmeansRun(vectors, k, seed) {
    let centers = initialCenters(vectors, k, seed), labels = [];
    for (let iteration = 0; iteration < 100; iteration++) {
      const next = vectors.map(vector => {
        const values = centers.map(center => distanceSquared(vector, center));
        return values.indexOf(Math.min(...values));
      });
      // Reassign a farthest non-singleton member if a cluster becomes empty.
      for (let group = 0; group < k; group++) {
        if (next.includes(group)) continue;
        const counts = Array.from({ length: k }, (_, id) => next.filter(label => label === id).length);
        const candidates = vectors.map((vector, i) => ({ i, error: distanceSquared(vector, centers[next[i]]) }))
          .filter(item => counts[next[item.i]] > 1).sort((a, b) => b.error - a.error || a.i - b.i);
        next[candidates[0].i] = group;
      }
      const unchanged = labels.length && next.every((label, i) => label === labels[i]);
      labels = next;
      centers = Array.from({ length: k }, (_, group) => {
        const members = vectors.filter((_, i) => labels[i] === group);
        return vectors[0].map((_, column) => sum(members.map(vector => vector[column])) / members.length);
      });
      if (unchanged) break;
    }
    return { labels: normalizeLabels(labels), inertia: sum(vectors.map((v, i) => distanceSquared(v, centers[labels[i]]))) };
  }

  function kmeans(vectors, k) {
    let best;
    for (let start = 0; start < 12; start++) {
      const result = kmeansRun(vectors, k, 313 + start * 97 + k * 31);
      if (!best || result.inertia < best.inertia - EPS ||
          Math.abs(result.inertia - best.inertia) <= EPS &&
          compareText(result.labels.join(','), best.labels.join(',')) < 0) best = result;
    }
    return best.labels;
  }

  function agglomerative(vectors, k) {
    const matrix = distances(vectors);
    let groups = vectors.map((_, i) => [i]);
    while (groups.length > k) {
      let best = Infinity, first = 0, second = 1;
      for (let i = 0; i < groups.length; i++) {
        for (let j = i + 1; j < groups.length; j++) {
          const value = sum(groups[i].map(a => sum(groups[j].map(b => matrix[a][b])))) /
            (groups[i].length * groups[j].length);
          if (value < best - EPS) { best = value; first = i; second = j; }
        }
      }
      groups[first] = [...groups[first], ...groups[second]].sort((a, b) => a - b);
      groups.splice(second, 1);
    }
    const labels = Array(vectors.length);
    groups.forEach((members, id) => members.forEach(i => { labels[i] = id; }));
    return normalizeLabels(labels);
  }

  function describeGroups(movies, labels) {
    return [...new Set(labels)].map(id => {
      const members = movies.filter((_, i) => labels[i] === id), counts = new Map();
      members.forEach(movie => canonicalGenres(movie).forEach(genre => counts.set(genre, (counts.get(genre) || 0) + 1)));
      const keywords = [...counts].sort((a, b) => b[1] - a[1] || compareText(a[0], b[0])).slice(0, 2).map(([name]) => name);
      const titleCase = text => text.replace(/\b[a-z]/g, char => char.toUpperCase());
      return { id, name: keywords.length ? keywords.map(titleCase).join(' / ') : 'Unspecified genres',
        keywords, movieIds: members.map(movie => movie.id) };
    });
  }

  function cluster(movies) {
    const { vectors, names } = features(movies);
    const distinct = new Set(vectors.map(vector => JSON.stringify(vector))).size;
    const maxK = Math.min(5, movies.length - 1, distinct), comparisons = [], candidates = [];
    for (let k = 2; k <= maxK; k++) {
      for (const [algorithm, run] of [['K-means', kmeans], ['Average-linkage', agglomerative]]) {
        const start = clock(), labels = run(vectors, k), score = silhouette(vectors, labels);
        const result = { algorithm, k, silhouette: score, milliseconds: Math.max(0, clock() - start) };
        comparisons.push(result); candidates.push({ ...result, labels });
      }
    }
    // Timing is reported, but not a tie-break: wall-clock jitter must not change groups.
    candidates.sort((a, b) => Math.abs(a.silhouette - b.silhouette) > EPS
      ? b.silhouette - a.silhouette : a.k - b.k ||
        (a.algorithm === b.algorithm ? 0 : a.algorithm === 'K-means' ? -1 : 1));
    const best = candidates[0] || { labels: movies.map(() => 0), algorithm: 'Single group',
      k: movies.length ? 1 : 0, silhouette: 0 };
    return { labels: best.labels, groups: describeGroups(movies, best.labels),
      algorithm: best.algorithm, k: best.k, silhouette: best.silhouette, comparisons,
      features: vectors, featureNames: names };
  }

  function recommend(movies, ratings, method = 'cosine') {
    const { vectors } = features(movies);
    if (!['cosine', 'jaccard'].includes(method)) throw new TypeError('Method must be cosine or jaccard.');
    const values = ratings && typeof ratings === 'object' && !Array.isArray(ratings) ? ratings : {};
    const seen = new Set(), preferences = [];
    movies.forEach((movie, i) => {
      if (!Object.prototype.hasOwnProperty.call(values, String(movie.id))) return;
      const rating = values[movie.id];
      if (typeof rating !== 'number' || !Number.isFinite(rating) || rating < 1 || rating > 5) return;
      seen.add(i);
      if (rating !== 3) preferences.push({ i, weight: rating - 3 });
    });
    if (!preferences.length) return [];
    const denominator = sum(preferences.map(item => Math.abs(item.weight)));
    const similarity = method === 'cosine' ? cosine : jaccard;
    return movies.map((movie, i) => {
      if (seen.has(i)) return null;
      const contributions = preferences.map(item => ({ ...item,
        value: item.weight * similarity(vectors[i], vectors[item.i]) }));
      const score = Math.max(-1, Math.min(1, sum(contributions.map(item => item.value)) / denominator));
      const positive = contributions.filter(item => item.value > EPS).sort((a, b) => b.value - a.value || a.i - b.i)[0];
      const negative = contributions.filter(item => item.value < -EPS).sort((a, b) => a.value - b.value || a.i - b.i)[0];
      const title = index => typeof movies[index].title === 'string' ? movies[index].title : String(movies[index].id);
      let reason = 'No genre overlap with your non-neutral ratings.';
      if (positive && negative) reason = `Balances genre overlap with liked “${title(positive.i)}” and disliked “${title(negative.i)}”.`;
      else if (positive) reason = `Shares genres with liked “${title(positive.i)}”.`;
      else if (negative) reason = `Shares genres with disliked “${title(negative.i)}”; ranked lower.`;
      return { id: movie.id, score, reason };
    }).filter(Boolean).sort((a, b) => b.score - a.score || compareText(String(a.id), String(b.id)));
  }

  return Object.freeze({ features, cosine, jaccard, silhouette, cluster, recommend });
});
