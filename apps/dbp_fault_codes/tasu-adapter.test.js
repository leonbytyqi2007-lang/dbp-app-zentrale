'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { REQUESTS, parseTasuDtcResponse } = require('./tasu-adapter');
const { decodeDiagnosticResponse } = require('./diagnostics');

const frame = (target, payload) => ({ errorCode: 'NO_ERROR', udsResponse: Uint8Array.from([0, 0, 0, 0, 0, 0, target, 0, 0, ...payload]) });

test('extracts stored, pending and permanent payloads from target ECU', () => {
  for (const [category, service, response] of [['stored', 0x03, 0x43], ['pending', 0x07, 0x47], ['permanent', 0x0A, 0x4A]]) {
    assert.equal(REQUESTS[category], service);
    const payload = parseTasuDtcResponse(frame(0x12, [response, 0x03, 0x00]), 0x12, service);
    const result = decodeDiagnosticResponse(payload);
    assert.equal(result.category, category);
    assert.equal(result.codes[0].code, 'P0300');
  }
});

test('ignores other ECUs and unrelated services', () => {
  assert.equal(parseTasuDtcResponse(frame(0x18, [0x43, 0, 0]), 0x12, 0x03), null);
  assert.equal(parseTasuDtcResponse(frame(0x12, [0x47, 0, 0]), 0x12, 0x03), null);
  assert.equal(parseTasuDtcResponse(frame(0x12, [0x7F, 0x03, 0x78]), 0x12, 0x03), null);
});

test('rejects ECU negative replies, truncated frames and unsafe services', () => {
  assert.throws(() => parseTasuDtcResponse(frame(0x12, [0x7F, 0x03, 0x31]), 0x12, 0x03), /rejected/);
  assert.throws(() => parseTasuDtcResponse(frame(0x12, [0x43, 0x03]), 0x12, 0x03), /Incomplete/);
  assert.throws(() => parseTasuDtcResponse(frame(0x12, [0x43, 0, 0]), 0x12, 0x04), /Unsupported/);
  assert.throws(() => parseTasuDtcResponse({ errorCode: 'TIMEOUT', udsResponse: [] }, 0x12, 0x03), /transport error/);
  assert.throws(() => parseTasuDtcResponse({ errorCode: 'NO_ERROR', udsResponse: [0] }, 0x12, 0x03), /Truncated/);
});
