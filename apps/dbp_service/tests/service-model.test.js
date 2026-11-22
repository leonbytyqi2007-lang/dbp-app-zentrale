'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildServiceView, normalizeServiceRecords } = require('../src/service-model');
const DAY = 86400000;
test('no fabricated service values at startup', () => {
  const view = buildServiceView([]);
  assert.equal(view.status, 'unavailable');
  assert.equal(view.items.length, 0);
  assert.equal(view.readOnly, true);
});
test('verified mileage and dates classify due, soon and ok', () => {
  const now = 200 * DAY;
  const view = buildServiceView([
    {kind:'engine-oil', distanceKm: -100},
    {kind:'brake-fluid', dueAt: now + 20 * DAY},
    {kind:'vehicle-check', distanceKm: 12000, dueAt: now + 90 * DAY}
  ], now);
  assert.deepEqual(view.items.map(x => x.status), ['due', 'soon', 'ok']);
});
test('reject unsupported, duplicated or unverified records', () => {
  assert.throws(() => normalizeServiceRecords([{kind:'engine-oil'}]), /no verified/);
  assert.throws(() => normalizeServiceRecords([{kind:'engine-oil',distanceKm:10},{kind:'engine-oil',distanceKm:20}]), /duplicate/);
  assert.throws(() => normalizeServiceRecords([{kind:'reset-service',distanceKm:10}]), /Invalid/);
  assert.throws(() => normalizeServiceRecords([{kind:'front-brakes',distanceKm:NaN}]), /distance/);
});
