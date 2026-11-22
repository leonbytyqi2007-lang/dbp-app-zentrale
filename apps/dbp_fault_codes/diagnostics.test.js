'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { decodeDiagnosticResponse, mergeDiagnosticResponses } = require('./diagnostics');

test('decodes stored, pending and permanent categories', () => {
  assert.equal(decodeDiagnosticResponse([0x43, 0x03, 0x00]).category, 'stored');
  assert.equal(decodeDiagnosticResponse([0x47, 0x03, 0x00]).category, 'pending');
  assert.equal(decodeDiagnosticResponse([0x4A, 0x03, 0x00]).category, 'permanent');
});

test('preserves category distinction and removes duplicates within each category', () => {
  const result = mergeDiagnosticResponses([
    [0x43, 0x03, 0x00, 0x03, 0x00],
    [0x47, 0x03, 0x00],
    Uint8Array.from([0x4A, 0, 0])
  ]);
  assert.deepEqual(result.stored.map(item => item.code), ['P0300']);
  assert.deepEqual(result.pending.map(item => item.code), ['P0300']);
  assert.deepEqual(result.permanent, []);
});

test('rejects invalid diagnostic responses', () => {
  assert.throws(() => decodeDiagnosticResponse([0x44, 0, 0]), /Unsupported/);
  assert.throws(() => decodeDiagnosticResponse([0x47, 0]), /Incomplete/);
  assert.throws(() => decodeDiagnosticResponse([0x43, -1, 0]), /Invalid/);
  assert.throws(() => mergeDiagnosticResponses(null), /response list/);
});
