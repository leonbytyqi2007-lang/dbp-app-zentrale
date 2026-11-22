'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { normalizeDtc, decodeDtc, decodeDtcBytes } = require('./dtc');

test('normalizes standard OBD-II codes', () => {
  assert.equal(normalizeDtc(' p0300 '), 'P0300');
  assert.equal(normalizeDtc('U0100'), 'U0100');
  assert.equal(normalizeDtc('P9999'), null);
  assert.equal(normalizeDtc(''), null);
  assert.equal(normalizeDtc(null), null);
});

test('decodes system and manufacturer-specific marker', () => {
  assert.deepEqual(decodeDtc('P0300'), {
    code: 'P0300', system: 'Powertrain', manufacturerSpecific: false, description: null
  });
  assert.equal(decodeDtc('B1234').manufacturerSpecific, true);
  assert.equal(decodeDtc('U0100').system, 'Network');
});

test('decodes raw bytes and rejects invalid input', () => {
  assert.equal(decodeDtcBytes(0x03, 0x00).code, 'P0300');
  assert.equal(decodeDtcBytes(0xC1, 0x00).code, 'U0100');
  assert.equal(decodeDtcBytes(-1, 0), null);
  assert.equal(decodeDtcBytes(256, 0), null);
  assert.equal(decodeDtcBytes(1.5, 0), null);
});
