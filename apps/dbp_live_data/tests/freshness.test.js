'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../package/src/main.js'), 'utf8');
function expression(name, until) {
  const start = source.indexOf(name);
  const end = source.indexOf(until, start);
  assert(start >= 0 && end > start, 'Missing expression boundary: ' + name);
  return source.slice(start, end);
}

test('OBD values expire instead of being reused forever', () => {
  const snippet = expression('const obdVal =', '\nconst obdFresh =');
  assert.match(snippet, /Date\.now\(\) - o\[k\]\.at < OBD_FRESH_MS/);
  const now = 20000;
  const get = new Function('o', 'OBD_FRESH_MS', 'Date', snippet + '\nreturn obdVal;');
  const fakeDate = { now: () => now };
  const value = get({ rpm: { value: 3500, at: 18000 }, speed: { value: 120, at: 10000 } }, 5000, fakeDate);
  assert.equal(value('rpm'), 3500);
  assert.equal(value('speed'), undefined);
});

test('vehicle temperatures and sport boost require fresh bus sources', () => {
  assert.match(source, /busC\('CDS\.statusEngineTemperature', raw\.coolant/);
  assert.match(source, /busC\('CDS\.statusEngineTemperature', raw\.oil/);
  assert.match(source, /busC\('Env\.ExteriorTemperature', raw\.outside/);
  assert.match(source, /busFresh\('FES\.statusSwitchDriveDynamicSport2'\)/);
});

test('gear display ignores old bus gear and cluster data', () => {
  assert.match(source, /busFresh\('Gearbox\.statusGearboxDrive'\) \? gearOf\(raw\.viGear\)/);
  assert.match(source, /busFresh\('Display\.functionalLibraryData'\) && typeof raw\.ddsGear/);
});
