'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createDiagnosticSession, buildDiagnosticSummary } = require('./session');

test('integrates all diagnostic categories into one renderer-ready summary', () => {
  const session = createDiagnosticSession();
  assert.equal(session.start().status, 'loading');
  const state = session.receive([
    [0x43, 0x03, 0x00],
    [0x47, 0x03, 0x00],
    [0x4A, 0xC1, 0x00]
  ], 100);
  const view = buildDiagnosticSummary(state);
  assert.equal(view.status, 'ready');
  assert.equal(view.total, 3);
  assert.deepEqual(view.categories.map(item => item.count), [1, 1, 1]);
  assert.equal(view.categories[2].entries[0].code, 'U0100');
  assert.equal(view.categories[0].entries[0].description, 'Description unavailable');
});

test('rejects malformed scans without deleting the last successful result', () => {
  const session = createDiagnosticSession();
  session.receive([[0x43, 0x03, 0x00], [0x47, 0, 0], [0x4A, 0, 0]], 10);
  const failed = session.receive([[0x44]], 20);
  assert.equal(failed.status, 'error');
  assert.equal(buildDiagnosticSummary(failed).total, 1);
  assert.equal(failed.updatedAt, 10);
  assert.match(failed.error, /Unsupported/);
});

test('returns independent snapshots and supports reset', () => {
  const session = createDiagnosticSession();
  const snapshot = session.receive([[0x43, 0x03, 0x00], [0x47, 0, 0], [0x4A, 0, 0]], 12);
  snapshot.categories.stored[0].code = 'P9999';
  snapshot.categories.stored.push({ code: 'P1111' });
  assert.deepEqual(session.getState().categories.stored.map(item => item.code), ['P0300']);
  assert.equal(buildDiagnosticSummary(session.reset()).total, 0);
  assert.equal(session.getState().status, 'idle');
});

test('incomplete scans never claim a clean vehicle', () => {
  const session = createDiagnosticSession();
  const incomplete = session.receive([[0x43, 0, 0]], 10);
  assert.equal(incomplete.status, 'error');
  assert.match(incomplete.error, /missing pending, permanent/);
  assert.equal(incomplete.updatedAt, null);
  const complete = session.receive([[0x43, 0, 0], [0x47, 0, 0], [0x4A, 0, 0]], 11);
  assert.equal(complete.status, 'ready');
  assert.equal(complete.updatedAt, 11);
  assert.equal(buildDiagnosticSummary(complete).total, 0);
});
