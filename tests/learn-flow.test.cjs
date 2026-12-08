'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const site = path.resolve(__dirname, '../site');
const KEY = 'omar.movie-picker.learn.v1';
const RATINGS_KEY = 'omar.movie-picker.v1';

// Small isolated DOM stub: enough for actual lesson event handlers and gates.
// This does not claim to replace browser layout/accessibility testing.
function guide(saved, options = {}) {
  let now = 10000000;
  const storage = new Map([[RATINGS_KEY, 'rating-state-must-stay-unchanged']]);
  if (saved) storage.set(KEY, JSON.stringify(saved));
  const elements = [], byId = new Map(), intervals = [];
  class Element {
    constructor(tag, attrs = {}) {
      this.tag = tag; this.attrs = attrs; this.alive = true; this.generated = [];
      this.id = attrs.id || ''; this.dataset = {}; this.style = {}; this.listeners = {};
      this.hidden = 'hidden' in attrs; this.disabled = 'disabled' in attrs;
      this.checked = 'checked' in attrs; this.value = attrs.value || '';
      this.textContent = ''; this.className = attrs.class || '';
      for (const [name, value] of Object.entries(attrs)) {
        if (name.startsWith('data-')) this.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
      }
      elements.push(this); if (this.id) byId.set(this.id, this);
    }
    set innerHTML(html) {
      for (const node of this.generated) node.alive = false;
      this.generated = parse(html);
      this.html = html;
    }
    get innerHTML() { return this.html || ''; }
    insertAdjacentHTML(_position, html) { this.generated.push(...parse(html)); }
    addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
    setAttribute(name, value) { this.attrs[name] = value; }
    getAttribute(name) { return this.attrs[name]; }
    focus() {}
    showModal() { this.open = true; }
    close() { this.open = false; this.emit('close'); }
    emit(name) { for (const callback of this.listeners[name] || []) callback({ target: this }); }
  }
  function parse(html) {
    const nodes = [];
    const decode = value => value.replace(/&(amp|quot|lt|gt|#39);/g,
      (_, name) => ({ amp: '&', quot: '"', lt: '<', gt: '>', '#39': "'" }[name]));
    for (const match of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
      const attrs = {};
      for (const attribute of match[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[attribute[1]] = decode(attribute[2] || '');
      nodes.push(new Element(match[1], attrs));
    }
    return nodes;
  }
  function query(selector) {
    return elements.filter(element => {
      if (!element.alive) return false;
      if (selector[0] === '.') return element.className.split(/\s+/).includes(selector.slice(1));
      const attributes = [...selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)];
      return attributes.length && attributes.every(([, name, value]) => name in element.attrs && (value === undefined || element.attrs[name] === value));
    });
  }
  parse(fs.readFileSync(path.join(site, 'learn.html'), 'utf8'));
  class ClockDate extends Date { static now() { return now; } }
  const window = { scrollTo() {}, print() {} };
  const context = vm.createContext({ window, Date: ClockDate,
    localStorage: {
      getItem: key => { if (options.blockStorage) throw Error('Storage blocked'); return storage.get(key) || null; },
      setItem: (key, value) => { if (options.blockStorage) throw Error('Storage blocked'); storage.set(key, value); }
    }, document: { getElementById: id => byId.get(id) || null, querySelectorAll: query },
    setInterval: callback => intervals.push(callback) });
  for (const filename of ['catalog.js', 'engine.js', 'learn-content.js', 'learn-visuals.js', 'learn-questions.js', 'learn.js']) {
    vm.runInContext(fs.readFileSync(path.join(site, filename), 'utf8'), context, { filename });
    if (filename === 'engine.js') window.MovieEngine = context.MovieEngine;
    if (filename === 'learn-visuals.js') window.LearnVisuals = context.LearnVisuals;
  }
  return {
    get: id => byId.get(id), query, window, storage,
    click(id) { const element = byId.get(id); assert.ok(element, `Missing ${id}`); element.emit('click'); },
    advance(ms) { now += ms; intervals.forEach(callback => callback()); },
    state() { return JSON.parse(storage.get(KEY) || 'null'); },
    rung(index) { const node = query('[data-rung]').find(element => Number(element.dataset.rung) === index); assert.ok(node); node.emit('click'); }
  };
}
function start() { const app = guide(); app.click('start'); return app; }
function freshState(overrides = {}) {
  return { version: 1, started: true, stage: 0, remainingMs: 1200000, running: false,
    startedAt: 0, finished: false, units: {}, drill: { pitch: false, ids: [], results: {} }, ...overrides };
}

test('lesson budgets total 20 minutes and practice storage never touches film ratings', () => {
  const app = start();
  assert.equal(app.window.LEARN_STEPS.reduce((total, step) => total + step.minutes, 0), 20);
  app.advance(10000);
  assert.equal(app.get('timer').textContent, '19:50');
  assert.equal(app.storage.get(RATINGS_KEY), 'rating-state-must-stay-unchanged');
});

test('pause freezes time and resume continues from the preserved balance', () => {
  const app = start(); app.advance(10000); app.click('pause'); app.advance(60000);
  assert.equal(app.get('timer').textContent, '19:50');
  assert.equal(app.state().running, false);
  app.click('pause'); app.advance(10000);
  assert.equal(app.get('timer').textContent, '19:40');
});

test('a running session accounts for time spent away before reopening', () => {
  const app = guide(freshState({ running: true, startedAt: 9940000 }));
  assert.equal(app.get('timer').textContent, '19:00');
  app.click('pause');
  assert.equal(app.state().remainingMs, 1140000);
});

test('global expiry stops the route and reopening preserves timed-out wording', () => {
  const app = start(); app.advance(1200000);
  assert.equal(app.get('finish').hidden, false);
  assert.equal(app.get('course').hidden, true);
  assert.equal(app.state().running, false);
  assert.equal(app.state().remainingMs, 0);
  assert.match(app.get('finish-eyebrow').textContent, /Twenty-minute/);
  const reopened = guide(app.state());
  assert.match(reopened.get('finish-eyebrow').textContent, /Twenty-minute/);
});

test('untimed revisit after an early finish cannot resume the timed session', () => {
  const app = start(); app.rung(9); app.click('hint');
  assert.equal(app.get('finish').hidden, false);
  app.click('continue-untimed');
  assert.equal(app.get('course').hidden, false);
  assert.equal(app.get('timer').textContent, 'Untimed');
  assert.equal(app.get('pause').hidden, true);
  app.advance(1500000);
  assert.equal(app.get('course').hidden, false);
});

test('purpose gate requires a checkpoint and spoken comparison; hints remain marked for revisit', () => {
  const app = start();
  assert.equal(app.get('next').disabled, true);
  app.query('[data-choice]').find(element => element.dataset.choice === '0').emit('click');
  assert.equal(app.get('next').disabled, true);
  app.click('compare'); assert.equal(app.get('next').disabled, false);
  app.click('next'); assert.equal(app.state().stage, 1);
  assert.equal(app.state().units.purpose.done, true);
  app.click('hint'); assert.equal(app.get('next').disabled, false);
  assert.equal(app.state().units.data.helped, true);
});

test('genre exercise checks actual selected genres before opening its activity gate', () => {
  const app = start(); app.rung(2);
  app.query('[data-choice]').find(element => element.dataset.choice === '0').emit('click');
  app.click('compare');
  assert.equal(app.get('next').disabled, true);
  app.query('[data-feature]').find(element => element.dataset.feature === 'Dramas').emit('click');
  app.click('feature-check');
  assert.equal(app.get('next').disabled, true);
  app.query('[data-feature]').find(element => element.dataset.feature === 'Dramas').emit('click');
  for (const genre of ['Action & Adventure', 'Sci-Fi & Fantasy', 'Thrillers']) {
    app.query('[data-feature]').find(element => element.dataset.feature === genre).emit('click');
  }
  app.click('feature-check');
  assert.equal(app.get('next').disabled, false);
});

test('default drill includes preferences and limitations as well as clustering concepts', () => {
  const app = start(); app.rung(9);
  const ids = app.state().drill.ids;
  assert.equal(ids.length, 6); assert.equal(new Set(ids).size, 6);
  assert.ok(ids.includes('preference-formula'), ids.join(', '));
  assert.ok(ids.includes('remaining-work') || ids.includes('browser-storage'), ids.join(', '));
});

test('help on preference arithmetic prioritizes its actual question id', () => {
  const app = start(); app.rung(6); app.click('hint'); app.rung(9);
  assert.equal(app.state().drill.ids[0], 'preference-formula');
});

test('six selected drill answers plus opening unlock completion', () => {
  const app = start(); app.rung(9);
  assert.equal(app.get('next').disabled, true);
  app.click('pitch-done');
  for (let i = 0; i < 6; i++) {
    assert.equal(app.get('next').disabled, true);
    app.click('reveal-drill'); app.click(i === 0 ? 'drill-revisit' : 'drill-got');
  }
  assert.equal(app.get('next').disabled, false);
  assert.equal(app.state().units.rehearsal.helped, true);
  app.click('next'); assert.equal(app.state().finished, true);
});

test('answers outside the selected six cannot unlock an unfinished drill', () => {
  const allIds = ['purpose', 'dataset', 'rating-types', 'features', 'clustering-purpose', 'two-cluster-methods',
    'cluster-selection', 'silhouette', 'similarity-example', 'preference-formula', 'empty-and-seen', 'browser-storage'];
  const app = guide(freshState({ stage: 9, drill: { pitch: true, ids: allIds.slice(0, 6),
    results: Object.fromEntries(allIds.slice(6).map(id => [id, 'got'])) } }));
  assert.equal(app.get('next').disabled, true);
});

test('reset needs explicit dialog confirmation and clears only guide state', () => {
  const app = start(); app.advance(10000); app.click('restart');
  app.get('reset-dialog').returnValue = 'cancel'; app.get('reset-dialog').emit('close');
  assert.equal(app.state().started, true);
  app.click('restart'); app.get('reset-dialog').returnValue = 'reset'; app.get('reset-dialog').emit('close');
  assert.equal(app.state().started, false); assert.equal(app.state().remainingMs, 1200000);
  assert.equal(app.get('welcome').hidden, false);
  assert.equal(app.storage.get(RATINGS_KEY), 'rating-state-must-stay-unchanged');
});

test('blocked storage keeps the lesson usable with a visible save warning', () => {
  const app = guide(undefined, { blockStorage: true }); app.click('start');
  assert.equal(app.get('course').hidden, false);
  assert.equal(app.get('save-warning').hidden, false);
});
