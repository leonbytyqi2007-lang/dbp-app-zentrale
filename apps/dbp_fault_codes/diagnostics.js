'use strict';

/**
 * Read-only parser for SAE J1979 stored, pending and permanent DTC responses.
 * Input must be a fully reassembled application payload (no CAN/ISO-TP headers).
 * Some ECU responses may include manufacturer-specific metadata: unsupported here.
 */
const { decodeDtcBytes } = require('./dtc');

const SERVICES = Object.freeze({
  0x43: 'stored',
  0x47: 'pending',
  0x4A: 'permanent'
});

function decodeDiagnosticResponse(payload) {
  if (!Array.isArray(payload) && !(payload instanceof Uint8Array)) {
    throw new TypeError('Expected array of response bytes');
  }
  const bytes = Array.from(payload);
  if (!bytes.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) {
    throw new RangeError('Invalid response byte');
  }
  const category = SERVICES[bytes[0]];
  if (!category) throw new Error('Unsupported diagnostic service');
  if ((bytes.length - 1) % 2 !== 0) throw new Error('Incomplete DTC pair');
  const codes = [];
  const seen = new Set();
  for (let i = 1; i < bytes.length; i += 2) {
    if (bytes[i] === 0 && bytes[i + 1] === 0) continue;
    const code = decodeDtcBytes(bytes[i], bytes[i + 1]);
    if (!seen.has(code.code)) {
      codes.push(code);
      seen.add(code.code);
    }
  }
  return { category, codes };
}

/**
 * Merge read-only results from different services without mixing their status.
 * A code may legitimately be stored and pending simultaneously.
 */
function mergeDiagnosticResponses(responses) {
  if (!Array.isArray(responses)) throw new TypeError('Expected response list');
  const categories = { stored: [], pending: [], permanent: [] };
  const seen = { stored: new Set(), pending: new Set(), permanent: new Set() };
  for (const response of responses) {
    const { category, codes } = decodeDiagnosticResponse(response);
    for (const code of codes) {
      if (seen[category].has(code.code)) continue;
      seen[category].add(code.code);
      categories[category].push(code);
    }
  }
  return categories;
}

module.exports = { decodeDiagnosticResponse, mergeDiagnosticResponses };
