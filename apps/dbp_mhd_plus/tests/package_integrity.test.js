'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

test('packaged MHD+ bridge observer matches maintained source byte for byte', () => {
  const source = fs.readFileSync(path.join(root, 'src/bridge-status.js'));
  const packaged = fs.readFileSync(path.join(root, 'package/src/bridge-status.js'));
  assert.deepEqual(packaged, source, 'package/src/bridge-status.js must match src/bridge-status.js');
});

test('packaged MHD+ main preserves three-page iDrive 7 structure', () => {
  const source = fs.readFileSync(path.join(root, 'package/src/main.js'), 'utf8');
  const screens = JSON.parse(fs.readFileSync(path.join(root, 'package/renderer/screens.json'), 'utf8'));
  assert.deepEqual(screens.screens.map(screen => screen.name), ['mapswitch', 'connect', 'xhp']);
  assert.match(source, /const STATES = \['mapswitch', 'connect', 'xhp'\]/);
  assert.match(source, /require\('\.\/bridge-status\.js'\)/);
  assert(screens.screens[1].components.filter(component => component.gpu === 'teleSeg')
    .every(component => component.name === 'flashStepSeg'),
    'MHD Flashing must expose only read-only step navigation, not vehicle-write controls');
  assert(screens.screens[2].components.filter(component => component.gpu === 'teleSeg')
    .every(component => component.name === 'xhpFlashStepSeg'),
    'xHP page must expose informational navigation only');
  assert.match(source, /if \(name === 'flashStepSeg'\)/);
  assert.match(source, /information tabs cannot dispatch diagnostic writes/);
});
