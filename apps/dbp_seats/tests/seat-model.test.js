'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {buildSeatView} = require('../src/seat-model');
test('empty source does not invent seat values', () => {
  const view = buildSeatView([]);
  assert.equal(view.status, 'unavailable');
  assert.equal(view.seats.length, 0);
  assert.equal(view.readOnly, true);
});
test('accepts verified driver and passenger seat status', () => {
  const view = buildSeatView([
    {side:'driver',heating:2,memorySlot:1},
    {side:'passenger',ventilation:3,heating:0}
  ]);
  assert.equal(view.status,'ready');
  assert.deepEqual(view.seats.map(s=>s.side),['driver','passenger']);
  assert.equal(view.seats[0].ventilation,null);
});
test('rejects duplicates, unsupported levels and unknown seats', () => {
  assert.throws(()=>buildSeatView([{side:'rear',heating:1}]),/side/);
  assert.throws(()=>buildSeatView([{side:'driver',heating:4}]),/heating/);
  assert.throws(()=>buildSeatView([{side:'driver',memorySlot:3}]),/memory/);
  assert.throws(()=>buildSeatView([{side:'driver'}]),/No verified/);
  assert.throws(()=>buildSeatView([{side:'driver',heating:1},{side:'driver',heating:2}]),/Duplicate/);
});
