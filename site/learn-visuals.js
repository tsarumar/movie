/* Local teaching diagrams. Pure HTML strings; no assets, storage or network. */
(function (root, factory) {
  'use strict';
  const visuals = factory();
  if (typeof module === 'object' && module.exports) module.exports = visuals;
  else root.LearnVisuals = visuals;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const navy = '#173c6b', red = '#aa1727', ink = '#252525';
  const muted = '#4d5966', pale = '#eef2f7', line = '#718299';
  const escape = value => String(value).replace(/[&<>"']/g,
    character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

  function text(x, y, value, options = {}) {
    return `<text x="${x}" y="${y}" fill="${options.color || ink}" font-size="${options.size || 22}" font-weight="${options.bold ? 700 : 400}" text-anchor="${options.anchor || 'start'}">${escape(value)}</text>`;
  }
  function box(x, y, width, height, fill = pale, stroke = '#bdc8d6') {
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
  }
  function down(x, y1, y2, color = line) {
    return `<path d="M${x} ${y1}V${y2 - 7}m-6 -1l6 7 6-7" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function figure(height, title, description, body, caption) {
    return `<figure class="learn-visual" style="margin:20px 0;padding:16px;border:1px solid #ccd0d5;border-radius:4px;background:#fff"><div style="overflow-x:auto"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 ${height}" role="img" aria-label="${escape(title)}" style="display:block;width:100%;min-width:280px;max-width:520px;height:auto;margin:auto;font-family:Arial,Helvetica,sans-serif"><title>${escape(title)}</title><desc>${escape(description)}</desc>${body}</svg></div><figcaption style="font:16px/1.55 Arial,Helvetica,sans-serif;color:${muted};margin-top:14px;max-width:720px">${caption}</figcaption></figure>`;
  }

  function pipeline() {
    const body = box(10, 15, 195, 135) + box(215, 15, 195, 135) +
      text(107, 48, 'Film facts', { bold: true, anchor: 'middle', color: navy }) +
      text(107, 84, '15 films', { anchor: 'middle' }) +
      text(107, 116, 'and genres', { anchor: 'middle' }) +
      text(312, 48, 'Your ratings', { bold: true, anchor: 'middle', color: navy }) +
      text(312, 84, 'Likes and', { anchor: 'middle' }) +
      text(312, 116, 'dislikes', { anchor: 'middle' }) +
      `<path d="M107 150V179H312V150M210 179V201" fill="none" stroke="${line}" stroke-width="3"/>` +
      down(210, 195, 220) + box(35, 223, 350, 104, navy, navy) +
      text(210, 262, 'Recommendation engine', { bold: true, color: '#fff', anchor: 'middle' }) +
      text(210, 300, 'Compare genre overlap', { color: '#fff', anchor: 'middle' }) +
      down(210, 329, 369) + box(35, 372, 350, 109, '#fff3f4', red) +
      text(210, 413, 'Unseen films', { bold: true, color: red, anchor: 'middle', size: 26 }) +
      text(210, 451, 'Ranked, with reasons', { anchor: 'middle' });
    return figure(496, 'How a personal recommendation is made',
      'Film genres and one person’s ratings are separate inputs. The engine compares genre overlap and ranks films the person has not rated.',
      body, 'Films you already rated are removed from the suggestions. With no rating above or below 3, the app asks you to rate a film first. <strong>Clustering is a separate browsing tool:</strong> its group labels never enter this ranking. Both jobs use the same genre facts.');
  }

  function featureComparison() {
    const row = (y, name, first, second, shared) =>
      box(10, y, 400, 76, shared ? '#eef2f7' : '#fff', '#ccd0d5') +
      text(25, y + 31, name, { bold: shared }) +
      text(280, y + 49, first, { bold: true, anchor: 'middle', color: navy, size: 26 }) +
      text(370, y + 49, second, { bold: true, anchor: 'middle', color: second === '0' ? muted : navy, size: 26 });
    const body = text(280, 49, 'Inception', { anchor: 'middle', size: 22, bold: true, color: navy }) +
      text(370, 49, 'Matrix', { anchor: 'middle', bold: true, color: navy }) +
      row(78, 'Action & Adventure', '1', '1', true) +
      row(162, 'Sci-Fi & Fantasy', '1', '1', true) +
      row(246, 'Thrillers', '1', '0', false) +
      box(10, 345, 400, 120, navy, navy) +
      text(210, 380, 'Shared genres: 2', { bold: true, anchor: 'middle', color: '#fff', size: 25 }) +
      text(210, 416, 'Cosine = 2 / √(3 × 2)', { anchor: 'middle', color: '#fff' }) +
      text(210, 449, '= 0.8165', { anchor: 'middle', color: '#fff', bold: true });
    return figure(480, 'Actual genre features: Inception and The Matrix',
      'Inception has Action and Adventure, Sci-Fi and Fantasy, and Thrillers. The Matrix has the first two. Binary vectors are 1,1,1 and 1,1,0 in this three-genre excerpt. They share two genres; cosine similarity is 0.8165.',
      body, '<strong>1 means present; 0 means absent.</strong> The full catalogue has 10 genre features; the seven not shown are zero for both films. The engine divides each vector by its length. Jaccard uses shared ÷ union: 2 ÷ 3 = <strong>0.6667</strong>.');
  }

  function clusterConcept() {
    const tiles = [
      { y: 58, name: 'Action / science fiction', films: ['Inception', 'The Matrix'], color: navy },
      { y: 219, name: 'Comedies', films: ['Superbad', 'The Other Guys'], color: red },
      { y: 380, name: 'Horror', films: ['The Conjuring', 'Insidious'], color: '#525969' }
    ];
    let body = text(210, 29, 'Similar genre sets go together', { anchor: 'middle', bold: true, color: navy });
    tiles.forEach(group => {
      body += box(10, group.y, 400, 145, '#fff', group.color) +
        text(28, group.y + 35, group.name, { bold: true, color: group.color }) +
        box(25, group.y + 54, 370, 34, pale, 'none') +
        text(40, group.y + 79, group.films[0]) +
        box(25, group.y + 98, 370, 34, pale, 'none') +
        text(40, group.y + 123, group.films[1]);
    });
    return figure(540, 'Clustering concept using six selected films',
      'A teaching subset of six films is arranged as three genre pairs: Inception with The Matrix, Superbad with The Other Guys, and The Conjuring with Insidious. The complete app instead evaluates all 15 films and selects five groups.',
      body, '<strong>This is a simplified six-film picture.</strong> The actual 15-film result has <strong>5 groups</strong>, selected by average linkage. K-means repeatedly assigns films to the nearest arithmetic centre; average linkage merges groups with the smallest average distance between their members. Neither method uses your ratings to build the groups. The group labels support the browsing filter; recommendation scores are computed separately.');
  }

  function silhouetteConcept() {
    const point = (x, y, color, radius = 8) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/>`;
    const body = box(15, 20, 390, 285, '#fafbfd', '#ccd0d5') +
      `<ellipse cx="99" cy="195" rx="68" ry="80" fill="#e5edf7" stroke="${navy}" stroke-width="2"/>` +
      `<ellipse cx="303" cy="110" rx="65" ry="58" fill="#fff0f2" stroke="${red}" stroke-width="2"/>` +
      `<ellipse cx="310" cy="245" rx="63" ry="43" fill="#eef0f3" stroke="#525969" stroke-width="2"/>` +
      `<path d="M94 181L127 223M94 181L283 113" stroke="${muted}" stroke-width="3" stroke-dasharray="5 5" fill="none"/>` +
      point(94, 181, navy, 12) + point(71, 220, navy) + point(127, 223, navy) + point(87, 147, navy) +
      point(283, 113, red) + point(320, 86, red) + point(324, 127, red) +
      point(286, 247, '#525969') + point(322, 228, '#525969') + point(334, 257, '#525969') +
      text(42, 63, 'This film', { bold: true, color: navy }) +
      `<path d="M91 73V158" fill="none" stroke="${navy}" stroke-width="2"/>` +
      text(118, 207, 'a', { bold: true, color: navy, size: 26 }) +
      text(182, 128, 'b', { bold: true, color: red, size: 26 }) +
      text(25, 350, 'a = mean distance to own group') +
      text(25, 390, 'b = nearest other group’s mean') +
      box(15, 423, 390, 82, navy, navy) +
      text(210, 473, 'silhouette = (b − a) / max(a, b)', { anchor: 'middle', color: '#fff', bold: true }) +
      text(25, 546, 'Near own group + far from others', { color: navy }) +
      text(25, 580, 'means a higher score.', { color: navy, bold: true });
    return figure(596, 'What the silhouette score measures',
      'A film sits in one of three illustrative groups. Distance a is its mean distance to other members of its own group. Distance b is the smallest mean distance to another group. A small a and large b give a higher silhouette. The drawing is conceptual and not a projection of the actual catalogue.',
      body, 'The app averages this score across all films. Scores range from −1 to 1: higher means better separation in the genre feature space. A film alone in its group scores 0. The drawing is conceptual; the actual selected score is <strong>0.4743</strong>. It does not measure whether people enjoyed the recommendations.');
  }

  function formula(score) {
    const value = typeof score === 'number' && Number.isFinite(score) ? Math.max(-1, Math.min(1, score)) : 0.816496580927726;
    const body = text(25, 38, 'Worked example', { bold: true, color: navy, size: 26 }) +
      text(25, 81, 'Your only rating: Inception = 5') +
      text(25, 123, 'Candidate: The Matrix') +
      box(15, 153, 390, 132, pale) +
      text(35, 188, 'Preference weight: 5 − 3 = 2') +
      text(35, 227, 'Genre similarity: 0.8165') +
      text(35, 266, 'Score: (2 × 0.8165) ÷ 2') +
      box(15, 308, 390, 89, navy, navy) +
      text(210, 364, `Preference match = ${value.toFixed(4)}`, { anchor: 'middle', color: '#fff', bold: true, size: 25 }) +
      text(25, 443, 'Rating 3: adds no preference') +
      text(25, 484, 'Rating 1: subtracts overlap') +
      text(25, 525, 'Rated films: never suggested');
    const custom = Math.abs(value - 0.816496580927726) > 1e-8;
    return figure(540, 'How a genre preference score is calculated',
      'Illustrative arithmetic: give Inception 5, subtract neutral rating 3 to get weight 2, multiply by cosine similarity 0.8165 to The Matrix, and divide by absolute weight 2. The result is a preference match of 0.8165, not a star prediction.',
      body, custom ? 'The highlighted value was supplied by the learning activity. The worked arithmetic above remains the single-rating Inception example. Scores are in <strong>[−1, 1]</strong>, not predicted stars.' : 'For several rated films, add all weighted similarities, then divide by the sum of absolute weights. Scores are in <strong>[−1, 1]</strong>. This is illustrative arithmetic, not a real participant response or predicted star rating.');
  }

  function architecture() {
    const body = box(30, 20, 360, 116) +
      text(210, 61, 'Local project files', { bold: true, anchor: 'middle', color: navy, size: 25 }) +
      text(210, 102, 'HTML + CSS + JavaScript', { anchor: 'middle' }) +
      down(210, 138, 177) + box(30, 181, 360, 112, navy, navy) +
      text(210, 223, 'Your browser', { bold: true, anchor: 'middle', color: '#fff', size: 26 }) +
      text(210, 264, 'Runs the calculations', { anchor: 'middle', color: '#fff' }) +
      down(210, 295, 335) + box(30, 339, 360, 115) +
      text(210, 380, 'Browser storage', { bold: true, anchor: 'middle', color: navy, size: 25 }) +
      text(210, 421, 'Profiles, ratings and notes', { anchor: 'middle' }) +
      down(210, 456, 496) + box(30, 500, 360, 112, '#fff3f4', red) +
      text(210, 541, 'Export a JSON backup', { bold: true, anchor: 'middle', color: red, size: 25 }) +
      text(210, 582, 'Keep or import the file', { anchor: 'middle' });
    return figure(627, 'Where calculations and ratings live',
      'HTML, CSS and JavaScript files load in the browser. The browser runs the engine and keeps profiles, ratings and notes in local storage. Export a JSON file to back up or transfer those values. Ratings are not sent to a server.',
      body, '<strong>No ratings server and no account.</strong> Another browser or computer has separate storage. On a shared computer, save a JSON backup before leaving; then remove your profile from that browser. Browser storage can be cleared or blocked.');
  }

  const lookup = { pipeline, features: featureComparison, clustering: clusterConcept,
    silhouette: silhouetteConcept, formula, architecture };
  function visual(id) { return Object.prototype.hasOwnProperty.call(lookup, id) ? lookup[id]() : ''; }
  return Object.freeze({ pipeline, featureComparison, clusterConcept, silhouetteConcept, formula, architecture, visual });
});
