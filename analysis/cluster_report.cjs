'use strict';
/* Reproduce the report's clustering tables from the actual 15-title catalog.
   This produces no participant ratings and does not change browser storage. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const engine = require('../site/engine.js');
const root = path.resolve(__dirname, '..');
const catalogPath = path.join(root, 'site/catalog.js');
const enginePath = path.join(root, 'site/engine.js');
const context = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(catalogPath, 'utf8'), context, { timeout: 1000 });
const movies = JSON.parse(JSON.stringify(context.window.MOVIES));
assert.equal(movies.length, 15, 'The report expects the selected 15-title catalog.');
const result = engine.cluster(movies), repeated = engine.cluster(movies);
assert.deepEqual(result.labels, repeated.labels);
assert.equal(result.algorithm, repeated.algorithm);
assert.equal(result.silhouette, repeated.silhouette);
assert.equal(result.comparisons.length, 8);
assert.ok(result.comparisons.every(item => Number.isFinite(item.silhouette)));
assert.equal(result.k, new Set(result.labels).size);
assert.equal(engine.recommend(movies, {}).length, 0);
assert.equal(engine.recommend(movies, Object.fromEntries(movies.map(movie => [movie.id, 3]))).length, 0);

const cosine = result.features.map(a => result.features.map(b => engine.cosine(a, b)));
const jaccard = result.features.map(a => result.features.map(b => engine.jaccard(a, b)));
const groups = result.groups.map(group => ({ ...group,
  titles: group.movieIds.map(id => movies.find(movie => movie.id === id).title) }));
const metadata = movies.map((movie, i) => ({ id: movie.id, title: movie.title,
  genres: movie.genres, group: result.labels[i], features: result.features[i] }));
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const inception = movies.findIndex(movie => movie.title === 'Inception');
const matrix = movies.findIndex(movie => movie.title === 'The Matrix');
const workedExample = {
  status: 'Illustrative arithmetic only, not a human response or evaluation dataset.',
  ratedTitle: 'Inception', illustrativeRating: 5, candidateTitle: 'The Matrix',
  sharedGenres: movies[inception].genres.filter(genre => movies[matrix].genres.includes(genre)),
  cosineSimilarity: cosine[inception][matrix], jaccardSimilarity: jaccard[inception][matrix],
  cosinePreferenceScore: engine.recommend(movies, { [movies[inception].id]: 5 })
    .find(item => item.id === movies[matrix].id).score,
  formula: '((5 - 3) * cosine(candidate, Inception)) / abs(5 - 3) = cosine(candidate, Inception)'
};

const report = {
  catalog: 'Historical Netflix convenience selection: 15 actual catalog records.',
  generatedAt: new Date().toISOString(), nodeVersion: process.version,
  sourceFiles: { catalog: 'site/catalog.js', engine: 'site/engine.js' },
  sourceSha256: { catalog: hash(catalogPath), engine: hash(enginePath) },
  model: {
    input: 'Genres only; descriptions, year, certificate, title and participant ratings do not enter clustering.',
    preprocessing: 'Trim, lowercase and deduplicate genres; binary vocabulary; L2 normalize each vector.',
    distance: 'Euclidean distance on L2-normalized binary genre vectors.',
    kmeans: '12 deterministic K-means++ starts per k; retain minimum inertia; arithmetic centers; maximum 100 iterations per start.',
    agglomerative: 'Average linkage: mean of all pairwise Euclidean distances across the two candidate groups.',
    selection: 'Highest mean Euclidean silhouette; tie tolerance 1e-10; then smaller k, then fixed K-means priority.',
    silhouette: '(b-a)/max(a,b), with singleton and zero-distance cases scoring zero.',
    timing: 'One measured invocation in this Node process; includes clustering plus silhouette. Timings are machine/load dependent, not universal algorithm speed claims, and not a selection tie-break.',
    limits: 'Separation of 15 convenience-selected genre vectors does not measure human recommendation accuracy. No participant responses are present.'
  },
  selected: { algorithm: result.algorithm, k: result.k, silhouette: result.silhouette,
    labels: result.labels, groups }, comparisons: result.comparisons,
  featureNames: result.featureNames, movies: metadata,
  pairwise: { ordering: movies.map(movie => ({ id: movie.id, title: movie.title })), cosine, jaccard },
  workedExample,
  checks: { deterministicLabels: true, deterministicSelection: true,
    candidateCount: result.comparisons.length, allScoresFinite: true,
    coldStartEmpty: true, neutralOnlyEmpty: true, groupsMatchLabels: true }
};

const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
function csv(name, rows) {
  fs.writeFileSync(path.join(__dirname, name), rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n');
}
fs.writeFileSync(path.join(__dirname, 'clustering.json'), JSON.stringify(report, null, 2) + '\n');
csv('cluster_comparisons.csv', [
  ['algorithm', 'k', 'euclidean_silhouette', 'measured_milliseconds', 'selected'],
  ...result.comparisons.map(item => [item.algorithm, item.k, item.silhouette, item.milliseconds,
    item.algorithm === result.algorithm && item.k === result.k])
]);
csv('cluster_membership.csv', [
  ['movie_id', 'title', 'group_id', 'group_name', 'genres'],
  ...metadata.map(movie => [movie.id, movie.title, movie.group,
    groups.find(group => group.id === movie.group).name, movie.genres.join(' | ')])
]);
csv('cluster_features.csv', [
  ['movie_id', 'title', ...result.featureNames],
  ...metadata.map(movie => [movie.id, movie.title, ...movie.features])
]);
csv('cluster_pairwise.csv', [
  ['left_id', 'left_title', 'right_id', 'right_title', 'cosine', 'jaccard'],
  ...movies.flatMap((left, i) => movies.slice(i + 1).map((right, offset) => {
    const j = i + offset + 1;
    return [left.id, left.title, right.id, right.title, cosine[i][j], jaccard[i][j]];
  }))
]);
console.log(JSON.stringify({ selected: report.selected, comparisons: report.comparisons,
  featureNames: report.featureNames, workedExample, checks: report.checks }, null, 2));
