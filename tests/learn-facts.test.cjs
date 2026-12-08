'use strict';
// Uses the real catalog and engine. Teaching profiles are calculations, never
// participant observations or recommendation accuracy data.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const Engine = require('../site/engine.js');
const root = path.resolve(__dirname, '..');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'site/catalog.js'), 'utf8'), context);
const movies = JSON.parse(JSON.stringify(context.window.MOVIES));
const facts = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/learn_facts.json'), 'utf8'));
const byId = new Map(movies.map((movie, index) => [movie.id, index]));
const { vectors } = Engine.features(movies);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);
const score = (ranking, id) => ranking.find(item => item.id === id)?.score;

test('learning facts identify the exact current catalog and engine', () => {
  for (const [file, hash] of Object.entries(facts.provenance.sha256)) {
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex'), hash);
  }
  assert.equal(movies.length, facts.catalog.movie_count);
  assert.equal(Engine.features(movies).names.length, facts.catalog.genre_feature_count);
});

test('real Inception and Matrix genre calculations match independent formulas', () => {
  const inception = movies[byId.get('s2980')], matrix = movies[byId.get('s6649')];
  assert.equal(inception.genres.length, 3);
  assert.equal(matrix.genres.length, 2);
  const common = inception.genres.filter(genre => matrix.genres.includes(genre));
  assert.equal(common.length, 2);
  near(Engine.cosine(vectors[byId.get(inception.id)], vectors[byId.get(matrix.id)]), 2 / Math.sqrt(3 * 2));
  near(Engine.jaccard(inception.genres, matrix.genres), 2 / 3);
  near(facts.similarity_worked_example.cosine, 2 / Math.sqrt(6));
});

test('neutral rating is seen and excluded while neutral-only gives no ranking', () => {
  assert.deepEqual(Engine.recommend(movies, { s2980: 3 }), []);
  const mixed = Engine.recommend(movies, { s2980: 3, s3020: 5 });
  assert.ok(mixed.length > 0);
  assert.ok(!mixed.some(item => item.id === 's2980' || item.id === 's3020'));
});

test('single non-neutral rating weights cancel in normalization', () => {
  const likeFour = Engine.recommend(movies, { s2980: 4 });
  const likeFive = Engine.recommend(movies, { s2980: 5 });
  const dislikeOne = Engine.recommend(movies, { s2980: 1 });
  const dislikeTwo = Engine.recommend(movies, { s2980: 2 });
  near(score(likeFive, 's6649'), 2 / Math.sqrt(6));
  near(score(dislikeOne, 's6649'), -2 / Math.sqrt(6));
  for (const item of likeFour) near(item.score, score(likeFive, item.id));
  for (const item of dislikeOne) near(item.score, score(dislikeTwo, item.id));
});

test('mixed likes and dislikes use both signed numerator and full denominator', () => {
  const cosine = Engine.recommend(movies, { s2980: 5, s3020: 1 });
  const jaccard = Engine.recommend(movies, { s2980: 5, s3020: 1 }, 'jaccard');
  near(score(cosine, 's6649'), (2 * 2 / Math.sqrt(6) - 2 * 0) / 4);
  near(score(cosine, 's6243'), (2 / Math.sqrt(6) - 2 * 1) / 4);
  near(score(jaccard, 's6649'), (2 * (2 / 3)) / 4);
  near(score(jaccard, 's6243'), (2 * (1 / 4) - 2 * 1) / 4);
  assert.ok(!cosine.some(item => item.id === 's2980' || item.id === 's3020'));
  assert.equal(cosine[0].id, 's6649');
  for (const [id, expected] of Object.entries(facts.two_rating_worked_example.candidate_scores)) {
    near(score(cosine, id), expected.cosine);
    near(score(jaccard, id), expected.jaccard);
  }
});

test('cluster teaching facts reflect the actual eight-way comparison', () => {
  const result = Engine.cluster(movies);
  assert.equal(result.algorithm, 'Average-linkage');
  assert.equal(result.k, 5);
  assert.equal(result.comparisons.length, 8);
  near(result.silhouette, 0.47433099474307133);
  near(result.silhouette, facts.clustering.selected_silhouette);
  assert.deepEqual([...new Set(result.comparisons.map(item => item.k))].sort(), [2, 3, 4, 5]);
  assert.equal(result.groups.reduce((sum, group) => sum + group.movieIds.length, 0), movies.length);
});

