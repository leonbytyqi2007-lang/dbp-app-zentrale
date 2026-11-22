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

test('multi-service view separates stored, pending and permanent codes', () => {
  const { createDiagnosticSession } = require('./session');
  const session = createDiagnosticSession();
  const state = session.receive([
    [0x43, 0x03, 0x00],
    [0x47, 0xC1, 0x00],
    [0x4A, 0x01, 0x00]
  ], 321);
  const view = buildFaultCodesView(state);
  assert.equal(view.status, 'ready');
  assert.equal(view.total, 3);
  assert.deepEqual(view.categories.map(category => category.type), ['stored', 'pending', 'permanent']);
  assert.deepEqual(view.categories.map(category => category.total), [1, 1, 1]);
  assert.equal(view.updatedAt, 321);
  assert.equal(view.categories[0].groups[0].system, 'Powertrain');
  assert.equal(view.categories[1].groups[0].system, 'Network');
});

test('multi-service view reports empty and error states without inventing results', () => {
  const { createDiagnosticSession } = require('./session');
  const session = createDiagnosticSession();
  assert.equal(buildFaultCodesView(session.getState()).message, 'No scan loaded');
  const empty = buildFaultCodesView(session.receive([[0x43, 0, 0], [0x47, 0, 0], [0x4A, 0, 0]], 10));
  assert.equal(empty.total, 0);
  assert.match(empty.message, /No OBD-II codes/);
  assert.throws(() => buildFaultCodesView({ status: 'ready', categories: { stored: [] } }), /Invalid diagnostic category/);
});
