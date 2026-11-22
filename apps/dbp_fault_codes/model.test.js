'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createFaultCodesModel } = require('./model');

test('starts idle and transitions through loading to ready', () => {
  const model = createFaultCodesModel();
  assert.deepEqual(model.getState(), { status: 'idle', codes: [], error: null, updatedAt: null });
  assert.equal(model.setLoading().status, 'loading');
  const ready = model.receiveStoredResponse([0x43, 0x03, 0x00], 123);
  assert.equal(ready.status, 'ready');
  assert.deepEqual(ready.codes.map(code => code.code), ['P0300']);
  assert.equal(ready.updatedAt, 123);
});

test('retains previous valid codes after malformed response', () => {
  const model = createFaultCodesModel();
  model.receiveStoredResponse([0x43, 0x03, 0x00], 10);
  const error = model.receiveStoredResponse([0x44, 0x03, 0x00], 20);
  assert.equal(error.status, 'error');
  assert.equal(error.codes[0].code, 'P0300');
  assert.equal(error.updatedAt, 10);
  assert.match(error.error, /Mode 03/);
});

test('state snapshots cannot mutate internal state', () => {
  const model = createFaultCodesModel();
  const state = model.receiveStoredResponse([0x43, 0x03, 0x00], 50);
  state.codes[0].code = 'P9999';
  state.codes.push({ code: 'P0000' });
  assert.deepEqual(model.getState().codes.map(code => code.code), ['P0300']);
  assert.equal(model.reset().status, 'idle');
  assert.deepEqual(model.getState().codes, []);
});
