'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const repoRoot = path.resolve(root, '../..');
const json = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));

test('Live Data package uses DBPerformance branding and ID7 metadata', () => {
  const pkg = json('package/package.json');
  assert.equal(pkg.name, 'dbp_live_data');
  assert.equal(pkg.productName, 'DBPerformance Live Data');
  assert.deepEqual(pkg.mguHmi, ['ID7']);
  assert.equal(pkg.main, 'javascript/runner.js');
  assert(pkg.files.includes('icon.png'));
  assert(pkg.files.includes('renderer'));
});

test('Live Data ships the canonical DBPerformance launcher icon', () => {
  const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
  const expected = fs.readFileSync(path.join(repoRoot, 'design/assets/dbperformance-logo.png'));
  const actual = fs.readFileSync(path.join(root, 'package/icon.png'));
  assert.equal(digest(actual), digest(expected));
});

test('Live Data retains native ID7 layouts and telemetry controls', () => {
  const screens = json('package/renderer/screens.json').screens;
  assert(screens.length >= 2, 'Expected telemetry and detail pages');
  assert.equal(screens.filter(screen => screen.entry).length, 1);
  const engine = screens.find(screen => screen.name === 'engine');
  assert(engine, 'Missing engine telemetry screen');
  assert(Array.isArray(engine.id7.components), 'Missing native ID7 component layout');
  const names = new Set(engine.id7.components.map(item => item.name));
  for (const name of ['rpmBar', 'boostBar', 'oilBar', 'coolantBar', 'speed']) {
    assert(names.has(name), 'Missing ID7 telemetry component: ' + name);
  }
});
