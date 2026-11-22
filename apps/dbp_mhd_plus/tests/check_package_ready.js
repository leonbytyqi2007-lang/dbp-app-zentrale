'use strict';
// DBPerformance MHD+ packaging gate. Run: node apps/dbp_mhd_plus/tests/check_package_ready.js
// This does not simulate vehicle operation or certify an installable package.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.resolve(__dirname, '..');
const pkgDir = path.join(root, 'package');
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const cfg = read('mgu-app.json');
const pkg = read('package/package.json');
const rhmi = read('package/rhmiData/application.json');
const errors = [];
function check(condition, message) { if (!condition) errors.push(message); }
check(cfg.id === pkg.name, 'mgu-app.json ID does not match package name');
check(pkg.mguHmi && pkg.mguHmi.includes('ID7'), 'ID7 missing from mguHmi');
check(pkg.main && fs.existsSync(path.join(pkgDir, pkg.main)), 'Runtime entry missing: package/' + pkg.main);
check(Array.isArray(pkg.files), 'package.json files list missing');
for (const file of pkg.files || []) {
  check(fs.existsSync(path.join(pkgDir, file)), 'Declared package file missing: ' + file);
}
for (const file of cfg.modules || []) {
  check(fs.existsSync(path.join(pkgDir, file)), 'Declared module missing: ' + file);
}
const descriptions = rhmi.application && rhmi.application.uiDescriptions || [];
const id7 = descriptions.find(x => (x.hmi || []).includes('ID7'));
check(!!id7, 'No ID7 RHMI UI description declared');
if (id7) {
  for (const key of ['applicationFilePath', 'uiDescriptionFilePath']) {
    check(fs.existsSync(path.join(pkgDir, 'rhmiData', id7[key] || '')), 'ID7 RHMI file missing: ' + key);
  }
}
if (errors.length) {
  console.error('NOT PACKAGE READY (' + errors.length + ' issues):');
  errors.forEach(e => console.error(' - ' + e));
  process.exitCode = 1;
} else {
  console.log('Static packaging structure OK; SDK build and vehicle tests still required.');
}
