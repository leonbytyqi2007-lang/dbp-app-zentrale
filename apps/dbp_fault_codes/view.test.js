'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createFaultCodesModel } = require('./model');
const { buildFaultCodesView } = require('./view');

test('shows idle, loading, and empty scan messages', () => {
  const model = createFaultCodesModel();
  assert.equal(buildFaultCodesView(model.getState()).message, 'No scan loaded');
  assert.equal(buildFaultCodesView(model.setLoading()).status, 'loading');
  const view = buildFaultCodesView(model.receiveStoredResponse([0x43, 0, 0], 1));
  assert.equal(view.total, 0);
  assert.match(view.message, /No stored/);
});

test('groups fault codes by system without invented descriptions', () => {
  const model = createFaultCodesModel();
  const view = buildFaultCodesView(model.receiveStoredResponse([0x43, 0x03, 0x00, 0xC1, 0x00], 123));
  assert.equal(view.total, 2);
  assert.deepEqual(view.groups.map(group => group.system), ['Powertrain', 'Network']);
  assert.equal(view.groups[0].entries[0].label, 'Description unavailable');
  assert.equal(view.updatedAt, 123);
});

test('displays errors while preserving previous scan results', () => {
  const model = createFaultCodesModel();
  model.receiveStoredResponse([0x43, 0x03, 0x00], 10);
  const view = buildFaultCodesView(model.receiveStoredResponse([0x44], 20));
  assert.equal(view.status, 'error');
  assert.equal(view.total, 1);
  assert.match(view.message, /Mode 03/);
});
