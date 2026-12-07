'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Engine = require('../site/engine.js');
const fixture = [
  { id: 'a', title: 'Action one', genres: ['Action'] },
  { id: 'b', title: 'Action two', genres: ['Action', 'Action'] },
  { id: 'c', title: 'Comedy one', genres: ['Comedy'] },
  { id: 'd', title: 'Comedy two', genres: ['Comedy'] },
  { id: 'e', title: 'Mixed', genres: ['Action', 'Comedy'] },
  { id: 'f', title: 'No tags', genres: [] }
];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);

test('features normalize and deduplicate genres, including case and blank values', () => {
  const result = Engine.features([{ id: 1, genres: [' Action ', 'action', 'COMEDY', '', null] }, { id: 2, genres: [] }]);
  assert.deepEqual(result.names, ['action', 'comedy']);
  near(result.vectors[0][0], 1 / Math.sqrt(2));
  near(Engine.cosine(result.vectors[0], result.vectors[0]), 1);
  assert.deepEqual(result.vectors[1], [0, 0]);
});

test('cosine and Jaccard cover identical, disjoint, empty and mixed vectors', () => {
  near(Engine.cosine([1, 0], [1, 0]), 1);
  near(Engine.cosine([1, 0], [0, 1]), 0);
  near(Engine.cosine([0, 0], [0, 0]), 0);
  near(Engine.cosine([NaN], [1]), 0);
  near(Engine.jaccard([' Action', 'action'], ['ACTION']), 1);
  near(Engine.jaccard(['action'], ['comedy']), 0);
  near(Engine.jaccard([], []), 0);
  near(Engine.jaccard([1 / Math.sqrt(2), 1 / Math.sqrt(2)], [1, 0]), .5);
});

test('silhouette is computed from distances, not ratings or label names', () => {
  const vectors = [[0], [1], [10], [11]];
  const score = Engine.silhouette(vectors, [0, 0, 1, 1]);
  const expected = ((1 - 1 / 10.5) + (1 - 1 / 9.5)) / 2;
  near(score, expected);
  near(score, Engine.silhouette(vectors, ['left', 'left', 'right', 'right']));
  assert.equal(Engine.silhouette([[1], [1], [1]], [0, 0, 1]), 0);
  assert.equal(Engine.silhouette([[0], [1]], [0, 1]), 0);
});

test('clustering is deterministic, rating-independent and discloses every candidate', () => {
  const first = Engine.cluster(fixture), second = Engine.cluster(fixture);
  assert.deepEqual(first.labels, second.labels);
  assert.equal(first.algorithm, second.algorithm);
  assert.equal(first.silhouette, second.silhouette);
  assert.deepEqual(first.labels, Engine.cluster(fixture.map((movie, i) => ({ ...movie, rating: i % 2 ? 1 : 5 }))).labels);
  assert.equal(first.comparisons.length, 6); // Four distinct profiles, k=2..4.
  for (const row of first.comparisons) {
    assert.ok(Number.isFinite(row.silhouette));
    assert.ok(Number.isFinite(row.milliseconds) && row.milliseconds >= 0);
  }
  assert.equal(new Set(first.labels).size, first.k);
  assert.equal(first.groups.flatMap(group => group.movieIds).length, fixture.length);
  assert.ok(first.groups.every(group => group.keywords.length <= 2));
  near(first.silhouette, Math.max(...first.comparisons.map(row => row.silhouette)));
});

test('two clearly separated identical-pair groups score perfectly', () => {
  const result = Engine.cluster(fixture.slice(0, 4));
  assert.deepEqual(result.labels, [0, 0, 1, 1]);
  assert.equal(result.k, 2);
  near(result.silhouette, 1);
});

test('empty, tiny, identical and zero-feature data never produce NaN', () => {
  for (const movies of [[], fixture.slice(0, 1), fixture.slice(0, 2), [{ id: 1, genres: [] }, { id: 2, genres: [] }, { id: 3, genres: [] }]]) {
    const result = Engine.cluster(movies);
    assert.ok(Number.isFinite(result.silhouette));
    assert.equal(result.labels.length, movies.length);
    assert.equal(result.k, movies.length ? 1 : 0);
  }
});

test('recommendation uses the declared preference formula and excludes all valid seen ratings', () => {
  const result = Engine.recommend(fixture, { a: 5, c: 1, f: 3 });
  assert.deepEqual(new Set(result.map(item => item.id)), new Set(['b', 'd', 'e']));
  near(result.find(item => item.id === 'b').score, .5);
  near(result.find(item => item.id === 'd').score, -.5);
  near(result.find(item => item.id === 'e').score, 0);
  assert.ok(result[0].reason.includes('liked'));
  assert.ok(result.at(-1).reason.includes('disliked'));
});

test('cold start, neutral only, unknown ids and malformed ratings are handled', () => {
  for (const ratings of [undefined, null, [], {}, { a: 3 }, { absent: 5 }, { a: '5', b: NaN, c: Infinity, d: 6, e: 0 }]) {
    assert.deepEqual(Engine.recommend(fixture, ratings), []);
  }
  const result = Engine.recommend(fixture, { a: 5, b: '5' });
  assert.ok(result.some(item => item.id === 'b')); // Invalid ratings do not mark a title as seen.
  assert.ok(result.every(item => Number.isFinite(item.score) && item.score >= -1 && item.score <= 1));
});

test('negative preferences reduce matching candidates; Jaccard is an explicit alternative', () => {
  const negative = Engine.recommend(fixture, { a: 1 });
  assert.ok(negative.find(item => item.id === 'b').score < 0);
  near(negative.find(item => item.id === 'c').score, 0);
  const cosine = Engine.recommend(fixture, { a: 5 }, 'cosine');
  const jaccard = Engine.recommend(fixture, { a: 5 }, 'jaccard');
  near(cosine.find(item => item.id === 'e').score, 1 / Math.sqrt(2));
  near(jaccard.find(item => item.id === 'e').score, .5);
  assert.throws(() => Engine.recommend(fixture, {}, 'stars'), /Method/);
});

test('validation rejects duplicate ids and malformed movie containers', () => {
  assert.throws(() => Engine.cluster(null), /array/);
  assert.throws(() => Engine.cluster([{ id: 1, genres: [] }, { id: '1', genres: [] }]), /unique/);
  assert.throws(() => Engine.cluster([{ id: 1, genres: 'Action' }]), /genres/);
  assert.throws(() => Engine.cluster([{ id: NaN, genres: [] }]), /id/);
});

test('browser global works without modules, dependencies or modifying input data', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('../site/engine.js'), 'utf8'), context);
  assert.equal(typeof context.MovieEngine.cluster, 'function');
  const before = JSON.stringify(fixture), ratings = Object.freeze({ a: 5, c: 1 });
  const grouped = context.MovieEngine.cluster(fixture);
  assert.equal(grouped.labels.length, fixture.length);
  assert.equal(context.MovieEngine.recommend(fixture, ratings).length, 4);
  assert.equal(JSON.stringify(fixture), before);
});

test('15-title varied fixture and singleton silhouettes remain finite', () => {
  const genres = ['action', 'adventure', 'comedy', 'drama', 'thriller'];
  const movies = Array.from({ length: 15 }, (_, i) => ({ id: i + 1,
    title: `Fixture ${i + 1}`, genres: genres.filter((_, j) => (i + 1) & (1 << j)) }));
  const result = Engine.cluster(movies);
  assert.equal(result.comparisons.length, 8);
  assert.ok(result.k >= 2 && result.k <= 5);
  assert.ok(result.labels.every(Number.isInteger));
  assert.ok(result.comparisons.every(item => Number.isFinite(item.silhouette)));
  near(Engine.silhouette([[0], [1], [10]], [0, 0, 1]), ((1 - .1) + (1 - 1 / 9)) / 3);
});
