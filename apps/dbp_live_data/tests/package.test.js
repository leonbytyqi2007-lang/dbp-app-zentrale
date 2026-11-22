'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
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

test('Live Data package includes a nonempty launcher icon', () => {
  const icon = fs.readFileSync(path.join(root, 'package/icon.png'));
  assert(icon.length > 100, 'Launcher icon missing or empty');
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

test('Live Data details never display fake sample diagnostics before first update', () => {
  const details = json('package/renderer/screens.json').screens.find(screen => screen.name === 'details');
  assert(details);
  for (const components of [details.components, details.id7.components]) {
    const field = components.find(component => component.name === 'details');
    assert(field && field.opts.text.includes('Waiting for vehicle readings'));
    assert(!field.opts.text.includes('RPM 5200'), 'Remove static simulated telemetry');
  }
});

test('Live Data retains upstream credit in both UI layouts', () => {
  const screens = json('package/renderer/screens.json').screens;
  for (const screen of screens) {
    for (const components of [screen.components, screen.id7.components]) {
      for (const item of components) {
        if (item.name.endsWith('Credit')) {
          assert.match(item.opts.text, /DBPerformance/);
          assert.match(item.opts.text, /IterioDev/);
          assert.match(item.opts.text, /RobertNisipeanu/);
        }
      }
    }
  }
});
