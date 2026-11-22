'use strict';

/**
 * Read-only BMW TASU response adapter, based on the response envelope used
 * by the packaged DBPerformance Live Data app.
 * This does NOT initiate ECU requests or provide an MGU connection.
 */
const REQUESTS = Object.freeze({ stored: 0x03, pending: 0x07, permanent: 0x0A });
const RESPONSES = Object.freeze({ 0x03: 0x43, 0x07: 0x47, 0x0A: 0x4A });

function parseTasuDtcResponse(event, target, requestService) {
  if (!Number.isInteger(target) || target < 0 || target > 255) {
    throw new RangeError('Invalid ECU target');
  }
  if (!Object.values(REQUESTS).includes(requestService)) {
    throw new RangeError('Unsupported read-only DTC service');
  }
  if (!event || event.errorCode !== 'NO_ERROR') {
    throw new Error('TASU transport error: ' + String(event && event.errorCode));
  }
  const raw = event.udsResponse;
  if (!Array.isArray(raw) && !(raw instanceof Uint8Array) && !Buffer.isBuffer(raw)) {
    throw new TypeError('Missing TASU response bytes');
  }
  const bytes = Array.from(raw);
  if (!bytes.every(byte => Number.isInteger(byte) && byte >= 0 && byte <= 255)) {
    throw new RangeError('Invalid TASU response byte');
  }
  if (bytes.length < 10) throw new Error('Truncated TASU response envelope');
  // All TASU subscribers see replies from multiple ECUs. Never mix targets.
  if (bytes[6] !== target) return null;
  if (bytes[2] === 0x7F) throw new Error('TASU negative response: ' + String(bytes[4]));
  if (bytes[9] === 0x7F) {
    if (bytes.length < 12) throw new Error('Truncated negative diagnostic response');
    if (bytes[10] !== requestService) return null;
    if (bytes[11] === 0x78) return null; // request pending, await final response
    throw new Error('ECU rejected DTC service ' + requestService + ' (NRC ' + bytes[11] + ')');
  }
  if (bytes[9] !== RESPONSES[requestService]) return null;
  const payload = bytes.slice(9);
  if ((payload.length - 1) % 2 !== 0) throw new Error('Incomplete DTC payload');
  return payload;
}

module.exports = { REQUESTS, parseTasuDtcResponse };
