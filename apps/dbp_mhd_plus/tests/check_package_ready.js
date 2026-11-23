'use strict';
// Checks source-unit readiness, not compiled runtime or in-vehicle compatibility.
// IterioDev's official source .tgz also lacks javascript/runner.js; build tooling generates it.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'package');
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const config = read('mgu-app.json');
const pkg = read('package/package.json');
const lock = read('package/npm-shrinkwrap.json');
const app = read('package/rhmiData/application.json').application;
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
check(config.id === pkg.name && lock.name === pkg.name, 'App/package/shrinkwrap names differ');
check(config.version === pkg.version && lock.version === pkg.version, 'Source/package/shrinkwrap versions differ');
check(config.schema === 1, 'Unsupported source manifest schema');
check(config.tree === 'package', 'Unexpected source tree');
check(Array.isArray(config.sdk) && config.sdk.length > 0, 'SDK build modules not declared');
check(pkg.mguHmi?.includes('ID7'), 'ID7 target missing');
check(pkg.main === 'javascript/runner.js', 'Unexpected generated entrypoint');
check(Array.isArray(config.modules) && config.modules.length > 0, 'Source modules not declared');
const seenModules = new Set();
for (const mod of config.modules || []) {
  const safe = typeof mod === 'string' && /^src\/[A-Za-z0-9_./-]+\.js$/.test(mod) &&
    !mod.split('/').includes('..') && !mod.includes('//');
  check(safe, 'Unsafe source module path: ' + mod);
  if (!safe) continue;
  check(!seenModules.has(mod), 'Duplicate source module: ' + mod);
  seenModules.add(mod);
  check(fs.existsSync(path.join(dir, mod)) && fs.statSync(path.join(dir, mod)).isFile(), 'Missing source module: ' + mod);
}
for (const name of ['icon.png','manifest.json','package.json','permissions.json','renderer','rhmiData','npm-shrinkwrap.json']) {
  check(fs.existsSync(path.join(dir, name)), 'Missing source asset: ' + name);
}
const id7 = (app.uiDescriptions || []).find(x => (x.hmi || []).includes('ID7'));
check(!!id7, 'Missing ID7 UI description');
if (id7) for (const key of ['applicationFilePath','uiDescriptionFilePath']) {
  check(!!id7[key] && fs.existsSync(path.join(dir, 'rhmiData', id7[key])), 'Missing ID7 UI asset: ' + key);
}
// The user-facing app must have exactly three distinct iDrive 7 screens.
const design = read('package/renderer/screens.json');
const screens = design.screens || [];
check(screens.length === 3, 'Expected exactly three DBPerformance pages');
check(screens.map(s => s.name).join(',') === 'mapswitch,connect,xhp',
  'Expected Live, MHD and xHP page order');
check(screens.filter(s => s.entry === true).length === 1 &&
  screens[0] && screens[0].entry === true, 'Only Live page may be the entry screen');
for (let i = 0; i < screens.length; i++) {
  const screen = screens[i];
  check(screen.kind === 'gpu', 'Unexpected screen renderer: ' + screen.name);
  const nav = (screen.components || []).find(c => c.name === 'dbpNav' + i);
  check(!!nav && nav.gpu === 'teleShell' && nav.opts &&
    nav.opts.sel === i && nav.opts.tabs ===
    'Live-Anpassungen, MHD Flashing, xHP Flashing',
    'Missing three-page navigation on ' + screen.name);
}
for (const name of ['flashSafety','flashHint','xhpFlashSafety','xhpFlashHint']) {
  const found = screens.some(s => (s.components || []).some(c => c.name === name));
  check(found, 'Missing flashing safety notice: ' + name);
}
if (errors.length) {
  console.error('SOURCE CHECK FAILED:');
  errors.forEach(e => console.error(' - ' + e));
  process.exitCode = 1;
} else {
  console.log('SOURCE CHECK PASS: build-tool-generated runner and installable .tgz NOT verified');
}
